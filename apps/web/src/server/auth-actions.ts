"use server";

import { redirect } from "next/navigation";
import { config } from "@/lib/config";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";

/** Sign the current user out and return to the sign-in screen. */
export async function signOutAction() {
  if (config.hasSupabase) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  redirect("/sign-in");
}
