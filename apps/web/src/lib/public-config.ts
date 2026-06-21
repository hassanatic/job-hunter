/**
 * Client-safe config. Only NEXT_PUBLIC_* values, accessed directly so Next
 * inlines them into the browser bundle at build time. Safe to import from
 * client components (unlike `@/lib/config`, which reads the full `process.env`
 * and is server-only).
 */
export const publicConfig = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  get hasSupabase() {
    return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  },
};
