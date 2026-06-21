import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { config } from "@/lib/config";
import { getDb, schema } from "@/lib/db/client";
import { isWorkerAuthed, asUser } from "@/lib/auth/worker-auth";
import { runAsUser } from "@/lib/auth/acting-user";
import { store } from "@/server/store";

export const runtime = "nodejs";

/**
 * Worker claims one pending `find_jobs` task (across all users). Returns the
 * user's decrypted LinkedIn session + preferences so the worker can search and
 * scrape. Secured by the worker shared secret.
 */
export async function POST(req: Request) {
  if (!isWorkerAuthed(req)) return new NextResponse("unauthorized", { status: 401 });
  if (!config.hasDatabase) return NextResponse.json({ task: null });

  const db = getDb();
  const [task] = await db
    .select()
    .from(schema.automationTasks)
    .where(and(eq(schema.automationTasks.type, "find_jobs"), eq(schema.automationTasks.status, "pending")))
    .orderBy(asc(schema.automationTasks.createdAt))
    .limit(1);
  if (!task) return NextResponse.json({ task: null });

  await db
    .update(schema.automationTasks)
    .set({ status: "running", updatedAt: new Date() })
    .where(eq(schema.automationTasks.id, task.id));

  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, task.userId)).limit(1);
  const user = asUser(task.userId, u?.email, u?.fullName);

  const { liAt, preferences } = await runAsUser(user, async () => {
    const secret = await store.getAccountSecret("linkedin");
    let liAt: string | null = null;
    try {
      liAt = secret ? (JSON.parse(secret).liAt as string) : null;
    } catch {
      liAt = null;
    }
    const preferences = await store.getPreferences();
    return { liAt, preferences };
  });

  return NextResponse.json({ task: { id: task.id, userId: task.userId }, liAt, preferences });
}
