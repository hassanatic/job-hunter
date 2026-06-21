import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { config } from "@/lib/config";
import { getDb, schema } from "@/lib/db/client";
import { isWorkerAuthed, asUser } from "@/lib/auth/worker-auth";
import { runAsUser } from "@/lib/auth/acting-user";
import { store } from "@/server/store";
import { parseJobDescription, scoreFit } from "@/lib/ai/engine";
import { LlmLimitError } from "@/lib/ai/errors";

export const runtime = "nodejs";

/**
 * Background enrichment: takes ONE job that's only had the fast heuristic parse
 * and runs the REAL AI analysis (parse JD + score fit vs the user's CV), then
 * persists it with `analyzed: true`. The worker calls this in a loop, paced by
 * the limit-aware scheduler. This is what turns the preliminary ~100% placeholder
 * scores into meaningful fit scores — without slowing down discovery/import.
 *
 * Returns: { done, jobId, fitScore } | { idle } | { limited, resetAt } | { failed }.
 */
export async function POST(req: Request) {
  if (!isWorkerAuthed(req)) return new NextResponse("unauthorized", { status: 401 });
  if (!config.hasDatabase) return NextResponse.json({ idle: true });

  const db = getDb();
  // Newest-first: the next job with no requirements, or not yet AI-analyzed.
  const [job] = await db
    .select()
    .from(schema.jobs)
    .where(
      sql`(${schema.jobs.parsedRequirements} IS NULL OR ${schema.jobs.parsedRequirements}->>'analyzed' IS DISTINCT FROM 'true')`,
    )
    .orderBy(desc(schema.jobs.createdAt))
    .limit(1);
  if (!job) return NextResponse.json({ idle: true });

  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, job.userId)).limit(1);
  const user = asUser(job.userId, u?.email, u?.fullName);

  try {
    const fitScore = await runAsUser(user, async () => {
      const profile = await store.getProfile();
      const parsed = await parseJobDescription(job.descriptionRaw, {
        sourceUrl: job.sourceUrl ?? undefined,
        company: job.companyName,
        title: job.title,
      });
      const fit = await scoreFit(profile, parsed.requirements);
      await store.updateJob(job.id, {
        parsedRequirements: { ...parsed.requirements, analyzed: true },
        fitScore: fit.fitScore,
      });
      return fit.fitScore;
    });
    return NextResponse.json({ done: true, jobId: job.id, title: job.title, company: job.companyName, fitScore });
  } catch (e) {
    if (e instanceof LlmLimitError) {
      return NextResponse.json({ limited: true, resetAt: e.resetAt?.toISOString(), message: e.message });
    }
    // Non-limit failure (e.g. flaky CLI). Mark analyzed so we don't hot-loop on a
    // poison job — the fast heuristic score stays. (CLI hardening is a follow-up.)
    const msg = e instanceof Error ? e.message : String(e);
    await runAsUser(user, async () => {
      const current = (job.parsedRequirements as Record<string, unknown> | null) ?? {};
      await store.updateJob(job.id, { parsedRequirements: { ...current, analyzed: true } as never });
    }).catch(() => {});
    console.error(`[enrich] failed for ${job.title} @ ${job.companyName}:`, e);
    return NextResponse.json({ failed: true, jobId: job.id, error: msg });
  }
}
