import "server-only";
import type { MasterProfile, ResumeContent } from "@job-hunter/shared";
import { generateCoverLetter, parseJobDescription, scoreFit, tailorCv } from "@/lib/ai/engine";
import { scoreAts } from "@/lib/ai/ats";
import { store } from "@/server/store";

/** A faithful, UN-tailored résumé straight from the profile — the ATS baseline. */
function baseResume(profile: MasterProfile): ResumeContent {
  return {
    headline: profile.contact.headline ?? "Software Engineer",
    summary: profile.summary ?? "",
    sections: [
      {
        title: "Experience",
        items: profile.experiences.map((e) => ({
          heading: e.title,
          subheading: e.company,
          dateRange: `${e.startDate} – ${e.endDate ?? "Present"}`,
          bullets: e.achievements.length ? e.achievements.map((a) => a.text) : [e.summary ?? ""],
        })),
      },
    ],
    skills: profile.skills.map((s) => s.name),
  };
}

/**
 * Generate the tailored CV + cover letter for a job, then create (or refresh)
 * its application in `draft`. All claims the tailoring made are written to the
 * claims ledger so the user stays consistent across companies.
 *
 * This is the heavy-AI moment. Discovery only stored a fast heuristic parse, so
 * here we re-parse the JD with the real model for high-quality requirements
 * (and persist them back so the job's fit/requirements improve), then tailor.
 */
export async function generateDocumentsForJob(jobId: string) {
  const job = await store.getJob(jobId);
  if (!job) throw new Error("Job not found.");

  const profile = await store.getProfile();
  const policy = await store.getStretchPolicy();

  // Re-parse with the real AI (discovery used heuristics). Persist the richer
  // requirements + refreshed fit so the UI and any retry benefit.
  const parsed = await parseJobDescription(job.descriptionRaw, { sourceUrl: job.sourceUrl, company: job.company, title: job.title });
  const requirements = parsed.requirements;
  const fit = await scoreFit(profile, requirements);
  await store.updateJob(jobId, { parsedRequirements: { ...requirements, analyzed: true }, fitScore: fit.fitScore });

  const [tailored, cover] = await Promise.all([
    tailorCv(profile, requirements, policy),
    generateCoverLetter(profile, requirements, job.company, job.title),
  ]);

  // Old-vs-new ATS: score the raw profile résumé against this job, then compare
  // to the tailored résumé so the user sees what tailoring bought them.
  const atsBefore = scoreAts(baseResume(profile), requirements).overall;
  const atsAfter = tailored.atsScore.overall;

  const cvDoc = await store.createDocument({
    jobId,
    kind: "cv",
    resume: tailored.resume,
    atsScore: tailored.atsScore.overall,
    templateId: "ats-clean",
    version: 1,
  });

  const clDoc = await store.createDocument({
    jobId,
    kind: "cover_letter",
    coverLetterBody: cover.body,
    templateId: "ats-clean",
    version: 1,
  });

  // Create or update the application for this job.
  const existing = (await store.listApplications()).find((a) => a.jobId === jobId);
  const app = existing
    ? await store.updateApplication(existing.id, {
        cvDocumentId: cvDoc.id,
        coverLetterDocumentId: clDoc.id,
        claimsSnapshot: tailored.claims,
        status: existing.status === "draft" ? "queued" : existing.status,
      })
    : await store.createApplication({
        jobId,
        companyId: job.companyId,
        status: "queued",
        channel: job.source === "linkedin" ? "linkedin_easy_apply" : "company_site",
        outcome: "pending",
        cvDocumentId: cvDoc.id,
        coverLetterDocumentId: clDoc.id,
        claimsSnapshot: tailored.claims,
        appliedAt: null,
        lastActivityAt: new Date().toISOString(),
        timeline: [{ at: new Date().toISOString(), type: "document_generated", message: "Tailored CV & cover letter generated" }],
      });

  if (app && tailored.claims.length) {
    await store.addClaims(job.companyId, app.id, tailored.claims);
  }

  return {
    application: app,
    cv: cvDoc,
    coverLetter: clDoc,
    atsScore: tailored.atsScore,
    atsBefore,
    atsAfter,
    atsDelta: atsAfter - atsBefore,
    tailoringNotes: tailored.tailoringNotes,
  };
}
