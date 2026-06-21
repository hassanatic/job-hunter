import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { config } from "@/lib/config";
import { getDb, schema } from "@/lib/db/client";
import { isWorkerAuthed, asUser } from "@/lib/auth/worker-auth";
import { runAsUser } from "@/lib/auth/acting-user";
import { store } from "@/server/store";
import { answerApplicationQuestion } from "@/lib/ai/engine";
import { LlmLimitError } from "@/lib/ai/errors";

export const runtime = "nodejs";

/**
 * Answer ONE application-form question for the worker, truthfully, from the
 * user's profile (their own Claude credential). The worker calls this when it
 * hits a question it can't fill deterministically. Returns a confidence so the
 * worker can refuse low-confidence answers (→ human review) rather than submit a
 * guess to a real employer.
 */
export async function POST(req: Request) {
  if (!isWorkerAuthed(req)) return new NextResponse("unauthorized", { status: 401 });
  if (!config.hasDatabase) return NextResponse.json({ answer: "", confidence: 0 });

  const body = (await req.json().catch(() => ({}))) as {
    userId?: string;
    question?: string;
    type?: string;
    options?: string[];
    company?: string;
    title?: string;
  };
  if (!body.userId || !body.question) return new NextResponse("missing userId/question", { status: 400 });

  const db = getDb();
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, body.userId)).limit(1);
  const user = asUser(body.userId, u?.email, u?.fullName);

  try {
    const out = await runAsUser(user, async () => {
      const profile = await store.getProfile();
      return answerApplicationQuestion(
        profile,
        body.question!,
        { type: body.type ?? "text", options: body.options },
        { company: body.company, title: body.title },
      );
    });
    return NextResponse.json(out);
  } catch (e) {
    if (e instanceof LlmLimitError) {
      return NextResponse.json({ limited: true, resetAt: e.resetAt?.toISOString(), message: e.message });
    }
    return NextResponse.json({ answer: "", confidence: 0, error: e instanceof Error ? e.message : String(e) });
  }
}
