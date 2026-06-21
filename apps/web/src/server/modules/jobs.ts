import "server-only";
import type { CreateJobInput, MasterProfile } from "@job-hunter/shared";
import { parseJobDescription, scoreFit } from "@/lib/ai/engine";
import { mockParseJd, mockFitScore } from "@/lib/ai/mock";
import { store } from "@/server/store";

/**
 * Create a job from pasted text (or a URL placeholder): parse requirements with
 * the AI engine, link/create the company, and score fit against the profile.
 * URL-only scraping is delegated to the automation worker (Phase 2).
 */
export async function createJobFromInput(input: CreateJobInput) {
  const descriptionRaw =
    input.descriptionRaw?.trim() ||
    `Job posting imported from ${input.sourceUrl}. (Paste the full description for best tailoring — URL scraping runs via the automation worker.)`;

  const parsed = await parseJobDescription(descriptionRaw, {
    sourceUrl: input.sourceUrl,
    company: input.company,
    title: input.title,
  });

  const profile = await store.getProfile();
  const fit = await scoreFit(profile, parsed.requirements);
  const company = await store.upsertCompanyByName(parsed.company);

  const job = await store.createJob({
    companyId: company.id,
    source: input.sourceUrl ? "company_site" : "manual",
    sourceUrl: input.sourceUrl,
    company: parsed.company,
    title: parsed.title,
    workArrangement: parsed.requirements.workArrangement ?? undefined,
    descriptionRaw,
    parsedRequirements: { ...parsed.requirements, analyzed: true }, // real AI parse
    fitScore: fit.fitScore,
  });

  return { job, fit };
}

/**
 * FAST path for bulk-discovered jobs (LinkedIn, etc.). Parses requirements +
 * scores fit with DETERMINISTIC HEURISTICS — no LLM — so importing dozens of
 * jobs takes seconds, not minutes (and never times out on the Claude CLI). The
 * expensive, high-quality AI pass runs later, on demand, at apply time
 * (`generateDocumentsForJob` re-parses the JD before tailoring). Discovery is
 * about capturing + ranking; tailoring is where the thinking belongs.
 */
export async function createDiscoveredJob(
  input: CreateJobInput & { location?: string },
  profileOverride?: MasterProfile,
) {
  const descriptionRaw =
    input.descriptionRaw?.trim() ||
    `Job posting imported from ${input.sourceUrl}. (Full description fetched at apply time.)`;

  const parsed = mockParseJd(descriptionRaw, input.company, input.title);
  const profile = profileOverride ?? (await store.getProfile());
  const fit = mockFitScore(profile, parsed.requirements);
  const company = await store.upsertCompanyByName(input.company || parsed.company);

  const job = await store.createJob({
    companyId: company.id,
    source: "linkedin",
    sourceUrl: input.sourceUrl,
    company: input.company || parsed.company,
    title: input.title || parsed.title,
    location: input.location,
    workArrangement: parsed.requirements.workArrangement ?? undefined,
    descriptionRaw,
    parsedRequirements: parsed.requirements,
    fitScore: fit.fitScore,
  });

  return { job, fit };
}
