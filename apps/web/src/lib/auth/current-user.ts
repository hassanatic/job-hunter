import "server-only";
import { config } from "@/lib/config";
import { createSupabaseServerClient } from "./supabase-server";
import { getActingUser } from "./acting-user";

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  isDemo: boolean;
}

/** Stable identity used in single-user/demo mode (no Supabase configured). */
export const DEMO_USER: CurrentUser = {
  id: "00000000-0000-0000-0000-000000000001",
  email: "habdullah.code@gmail.com",
  fullName: "Hassan Abdullah",
  isDemo: true,
};

/**
 * The current user. Returns the Supabase-authenticated user when configured,
 * otherwise the demo identity so the app is fully usable single-user with no
 * auth setup. Returns null only when Supabase is configured but no session.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  // Worker-initiated requests run inside runAsUser() — honor that first.
  const acting = getActingUser();
  if (acting) return acting;

  if (!config.hasSupabase) return DEMO_USER;

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;

  return {
    id: data.user.id,
    email: data.user.email ?? "",
    fullName: (data.user.user_metadata?.full_name as string) ?? data.user.email ?? "User",
    isDemo: false,
  };
}
