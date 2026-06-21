import "server-only";
import { config } from "@/lib/config";
import { store } from "@/server/store";

/** The AI credential resolved for the current request/user. */
export type ResolvedAi =
  | { mode: "mock" }
  | { mode: "api"; apiKey: string }
  | { mode: "subscription"; oauthToken: string };

/**
 * Resolve which Claude credential to use, per user:
 *  1. the user's OWN credential entered in-app (so each user pays with their own
 *     Claude account, and two users with the same key still keep separate data);
 *  2. else the global env credential (single-tenant / self-host);
 *  3. else mock (offline demo).
 */
export async function resolveUserAi(): Promise<ResolvedAi> {
  try {
    const cred = await store.getClaudeCredential();
    if (cred?.secret) {
      return cred.provider === "api"
        ? { mode: "api", apiKey: cred.secret }
        : { mode: "subscription", oauthToken: cred.secret };
    }
  } catch {
    // Not authenticated / demo mode — fall through to env.
  }
  if (config.ai.provider === "api" && config.ai.apiKey) return { mode: "api", apiKey: config.ai.apiKey };
  if (config.ai.provider === "subscription" && config.ai.oauthToken) return { mode: "subscription", oauthToken: config.ai.oauthToken };
  return { mode: "mock" };
}
