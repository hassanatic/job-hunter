import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { renderToBuffer } from "@react-pdf/renderer";
import { config } from "@/lib/config";
import { getDb, schema } from "@/lib/db/client";
import { isWorkerAuthed, asUser } from "@/lib/auth/worker-auth";
import { runAsUser } from "@/lib/auth/acting-user";
import { store } from "@/server/store";
import { ResumeDocument } from "@/server/pdf/resume-document";

export const runtime = "nodejs";

/**
 * Worker claims one pending `apply_linkedin` task. The CV/cover letter were
 * already generated when the task was queued (Claude-paced); here we render the
 * CV to a PDF and hand it to the worker along with the job + LinkedIn session so
 * it can submit Easy Apply (human-paced).
 */
export async function POST(req: Request) {
  if (!isWorkerAuthed(req)) return new NextResponse("unauthorized", { status: 401 });
  if (!config.hasDatabase) return NextResponse.json({ task: null });

  const db = getDb();
  const [task] = await db
    .select()
    .from(schema.automationTasks)
    .where(and(eq(schema.automationTasks.type, "apply_linkedin"), eq(schema.automationTasks.status, "pending")))
    .orderBy(asc(schema.automationTasks.createdAt))
    .limit(1);
  if (!task) return NextResponse.json({ task: null });

  await db.update(schema.automationTasks).set({ status: "running", updatedAt: new Date() }).where(eq(schema.automationTasks.id, task.id));

  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, task.userId)).limit(1);
  const user = asUser(task.userId, u?.email, u?.fullName);
  const payload = task.payload as { jobId?: string; applicationId?: string; cvDocumentId?: string; coverDocumentId?: string };

  const prepared = await runAsUser(user, async () => {
    const [profile, job, cv, cover] = await Promise.all([
      store.getProfile(),
      payload.jobId ? store.getJob(payload.jobId) : Promise.resolve(undefined),
      payload.cvDocumentId ? store.getDocument(payload.cvDocumentId) : Promise.resolve(undefined),
      payload.coverDocumentId ? store.getDocument(payload.coverDocumentId) : Promise.resolve(undefined),
    ]);
    let cvBase64: string | undefined;
    if (cv?.resume) {
      const buf = await renderToBuffer(<ResumeDocument contact={profile.contact} resume={cv.resume} templateId={cv.templateId} />);
      cvBase64 = Buffer.from(buf).toString("base64");
    }
    const c = profile.contact;
    const [firstName, ...rest] = (c.fullName ?? "").split(/\s+/);
    return {
      jobId: payload.jobId,
      applicationId: payload.applicationId,
      sourceUrl: job?.sourceUrl,
      company: job?.company,
      title: job?.title,
      cvBase64,
      cvFilename: `${c.fullName} - CV.pdf`,
      coverLetterText: cover?.coverLetterBody,
      // Deterministic answers the worker fills directly (no AI needed).
      answers: {
        fullName: c.fullName,
        firstName: firstName ?? "",
        lastName: rest.join(" "),
        email: c.email ?? "",
        phone: c.phone ?? "",
        location: c.location ?? "",
        linkedin: c.linkedin ?? "",
        website: c.website ?? c.github ?? "",
        yearsExperience: profile.totalYearsExperience,
      },
    };
  });

  return NextResponse.json({ task: { id: task.id, userId: task.userId }, ...prepared });
}
