import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { config } from "@/lib/config";
import { getDb, schema } from "@/lib/db/client";
import { isWorkerAuthed, asUser } from "@/lib/auth/worker-auth";
import { runAsUser } from "@/lib/auth/acting-user";
import { store } from "@/server/store";

export const runtime = "nodejs";

/** Worker reports the outcome of an Easy Apply attempt. */
export async function POST(req: Request) {
  if (!isWorkerAuthed(req)) return new NextResponse("unauthorized", { status: 401 });
  if (!config.hasDatabase) return NextResponse.json({ ok: false });

  const body = (await req.json()) as {
    taskId?: string;
    userId: string;
    applicationId?: string;
    status: "applied" | "needs_review" | "failed";
    detail?: string;
  };
  if (!body.userId) return new NextResponse("missing userId", { status: 400 });

  const db = getDb();
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, body.userId)).limit(1);
  const user = asUser(body.userId, u?.email, u?.fullName);

  await runAsUser(user, async () => {
    if (!body.applicationId) return;
    // On success, flip the status (sets appliedAt + a "Moved to applied" event).
    if (body.status === "applied") await store.setApplicationStatus(body.applicationId, "applied");
    // Always record a human-readable activity entry so the outcome + reason is
    // visible on the job page (needs_review / failed have no status of their own).
    const app = await store.getApplication(body.applicationId);
    if (app) {
      const message =
        body.status === "applied"
          ? `Applied via LinkedIn Easy Apply${body.detail && body.detail !== "dry-run" ? ` — ${body.detail}` : ""}`
          : body.status === "needs_review"
            ? `Stopped for review: ${body.detail ?? "needs your input before submitting"}`
            : `Apply failed: ${body.detail ?? "unknown error"}`;
      await store.updateApplication(body.applicationId, {
        timeline: [...app.timeline, { at: new Date().toISOString(), type: `apply_${body.status}`, message }],
      });
    }
  });

  if (body.taskId) {
    const taskStatus = body.status === "applied" ? "succeeded" : body.status === "needs_review" ? "needs_review" : "failed";
    await db
      .update(schema.automationTasks)
      .set({ status: taskStatus, lastError: body.status === "failed" ? body.detail ?? null : null, updatedAt: new Date() })
      .where(eq(schema.automationTasks.id, body.taskId));
  }
  return NextResponse.json({ ok: true });
}
