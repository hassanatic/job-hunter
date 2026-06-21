"use client";

import { createBrowserClient } from "@supabase/ssr";
import { publicConfig } from "@/lib/public-config";

/** Browser-side Supabase client for the sign-in form. */
export function createSupabaseBrowserClient() {
  return createBrowserClient(publicConfig.supabaseUrl, publicConfig.supabaseAnonKey);
}
