import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { config } from "@/lib/config";
import { getDb, schema } from "@/lib/db/client";
import { isWorkerAuthed, asUser } from "@/lib/auth/worker-auth";
import { runAsUser } from "@/lib/auth/acting-user";
import { store } from "@/server/store";

export const runtime = "nodejs";

/**
 * The worker reports whether LinkedIn is connected via its persistent on-disk
 * profile. We store a cookie-LESS marker (mode = persistent-profile) so the web
 * UI shows "Connected" and gates the Find jobs / Auto-apply buttons — the actual
 * session never leaves the user's machine.
 *
 * Resolves the user by `email` when given; otherwise falls back to the sole user
 * (single-tenant self-host). Secured by the worker shared secret.
 */
export async function POST(req: Request) {
  if (!isWorkerAuthed(req)) return new NextResponse("unauthorized", { status: 401 });
  if (!config.hasDatabase) return NextResponse.json({ ok: true, note: "no database (demo mode)" });

  const body = (await req.json().catch(() => ({}))) as { connected?: boolean; host?: string; email?: string };
  const connected = body.connected !== false; // default true

  const db = getDb();
  let row: { id: string; email: string; fullName: string | null } | undefined;
  if (body.email) {
    [row] = await db.select().from(schema.users).where(eq(schema.users.email, body.email)).limit(1);
    if (!row) return NextResponse.json({ error: `no user with email ${body.email}` }, { status: 404 });
  } else {
    const rows = await db.select().from(schema.users).limit(2);
    if (rows.length === 0) return NextResponse.json({ error: "no users exist yet" }, { status: 404 });
    if (rows.length > 1)
      return NextResponse.json(
        { error: "multiple users — set LINKEDIN_USER_EMAIL on the worker to choose one" },
        { status: 409 },
      );
    row = rows[0];
  }
  if (!row) return NextResponse.json({ error: "could not resolve user" }, { status: 404 });

  const user = asUser(row.id, row.email, row.fullName);
  await runAsUser(user, async () => {
    if (connected) {
      const marker = JSON.stringify({
        mode: "persistent-profile",
        host: body.host ?? null,
        connectedAt: new Date().toISOString(),
      });
      // label = host so the UI can show where the profile lives.
      await store.connectAccount("linkedin", body.host ?? "worker", marker);
    } else {
      await store.disconnectAccount("linkedin");
    }
  });

  return NextResponse.json({ ok: true, user: row.email, connected });
}
