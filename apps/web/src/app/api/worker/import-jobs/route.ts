import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { config } from "@/lib/config";
import { getDb, schema } from "@/lib/db/client";
import { isWorkerAuthed, asUser } from "@/lib/auth/worker-auth";
import { runAsUser } from "@/lib/auth/acting-user";
import { createDiscoveredJob } from "@/server/modules/jobs";
import { store } from "@/server/store";

export const runtime = "nodejs";

interface DiscoveredJob {
  title?: string;
  company?: string;
  location?: string;
  descriptionRaw?: string;
  sourceUrl?: string;
}

/**
 * Worker submits jobs discovered on LinkedIn. We import each AS THAT USER
 * (runAsUser), so the existing pipeline parses requirements + scores fit with
 * the user's own Claude credential, and the jobs land in their account.
 */
export async function POST(req: Request) {
  if (!isWorkerAuthed(req)) return new NextResponse("unauthorized", { status: 401 });
  if (!config.hasDatabase) return NextResponse.json({ imported: 0 });

  const body = (await req.json()) as { taskId?: string; userId: string; jobs?: DiscoveredJob[] };
  if (!body.userId) return new NextResponse("missing userId", { status: 400 });

  const db = getDb();
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, body.userId)).limit(1);
  const user = asUser(body.userId, u?.email, u?.fullName);

  let imported = 0;
  let failed = 0;
  const errors: string[] = [];
  await runAsUser(user, async () => {
    const profile = await store.getProfile(); // fetch once, reuse for every job
    for (const j of body.jobs ?? []) {
      if (!j.descriptionRaw && !j.sourceUrl) continue;
      try {
        // Fast deterministic import (no LLM) — heavy AI happens at apply time.
        await createDiscoveredJob({ descriptionRaw: j.descriptionRaw, sourceUrl: j.sourceUrl, company: j.company, title: j.title, location: j.location }, profile);
        imported++;
      } catch (e) {
        // skip a malformed/dup job, keep importing the rest — but record why.
        failed++;
        const msg = e instanceof Error ? e.message : String(e);
        if (errors.length < 5) errors.push(`${j.title ?? "?"} @ ${j.company ?? "?"}: ${msg}`);
        console.error(`[import-jobs] failed: ${j.title ?? "?"} @ ${j.company ?? "?"}`, e);
      }
    }
  });

  if (body.taskId) {
    await db
      .update(schema.automationTasks)
      .set({ status: "succeeded", result: { imported, failed, errors }, updatedAt: new Date() })
      .where(eq(schema.automationTasks.id, body.taskId));
  }
  return NextResponse.json({ imported, failed, errors });
}
