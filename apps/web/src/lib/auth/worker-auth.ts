import { config } from "@/lib/config";

/** True when a request carries the worker shared secret (Bearer token). */
export function isWorkerAuthed(req: Request): boolean {
  const secret = config.workerSharedSecret;
  if (!secret) return false;
  return (req.headers.get("authorization") ?? "") === `Bearer ${secret}`;
}

/** Build a CurrentUser-shaped object for runAsUser from a DB user row. */
export function asUser(id: string, email?: string | null, fullName?: string | null) {
  return { id, email: email ?? "", fullName: fullName ?? "User", isDemo: false };
}
