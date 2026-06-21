/**
 * Central runtime config. Reads env once and exposes typed flags. The app runs
 * in "demo mode" (in-memory sample data, mock AI) until you wire real services,
 * so `pnpm dev` shows a populated product with zero setup.
 */
// Guarded so an accidental client import can't throw "process is not defined".
// Client code should use `@/lib/public-config` instead.
const env: Record<string, string | undefined> = typeof process !== "undefined" ? process.env : {};

export type AiProvider = "mock" | "api" | "subscription";

function resolveAiProvider(): AiProvider {
  const explicit = env.AI_PROVIDER as AiProvider | undefined;
  if (explicit === "mock" || explicit === "api" || explicit === "subscription") return explicit;
  // Subscription-first (user preference): prefer the Max subscription if its
  // credentials look present, then a pay-per-token API key, else mock.
  if (env.CLAUDE_CODE_OAUTH_TOKEN || env.CLAUDE_SUBSCRIPTION === "true") return "subscription";
  if (env.ANTHROPIC_API_KEY) return "api";
  return "mock";
}

export const config = {
  nodeEnv: env.NODE_ENV ?? "development",

  /** No database configured → use the in-memory demo store. */
  hasDatabase: Boolean(env.DATABASE_URL),
  databaseUrl: env.DATABASE_URL ?? "",
  directUrl: env.DIRECT_URL ?? env.DATABASE_URL ?? "",

  /** Supabase auth. When unset, the app runs single-user with a demo identity. */
  supabase: {
    url: env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    anonKey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  },
  hasSupabase: Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY),

  ai: {
    /** mock | api | subscription. See resolveAiProvider(). */
    provider: resolveAiProvider(),
    apiKey: env.ANTHROPIC_API_KEY ?? "",
    /** OAuth token from `claude setup-token` for subscription mode. */
    oauthToken: env.CLAUDE_CODE_OAUTH_TOKEN ?? "",
    /** Path/name of the Claude CLI used in subscription mode. */
    claudeBin: env.CLAUDE_BIN ?? "claude",
    /** Kill a subscription (claude CLI) call after this long, so it can't hang forever. */
    subscriptionTimeoutMs: Number(env.AI_SUBSCRIPTION_TIMEOUT_MS ?? 120_000),
    /** Default cooldown (minutes) when a limit error has no parseable reset time. */
    limitCooldownMinutes: Number(env.AI_LIMIT_COOLDOWN_MIN ?? 60),
    /**
     * Three tiers by task complexity:
     *  - fast  (Haiku): cheap/simple — JD parsing, fit scoring, outreach drafts, tests
     *  - smart (Sonnet): medium — CV extraction, cover letters
     *  - max   (Opus): complex/thinking — CV tailoring (the highest-stakes generation)
     */
    models: {
      fast: env.ANTHROPIC_MODEL_FAST ?? "claude-haiku-4-5-20251001",
      smart: env.ANTHROPIC_MODEL_SMART ?? "claude-sonnet-4-6",
      max: env.ANTHROPIC_MODEL_MAX ?? "claude-opus-4-8",
    },
  },

  /** Kept for UI/back-compat: is a pay-per-token API key configured. */
  get hasAnthropic() {
    return Boolean(env.ANTHROPIC_API_KEY);
  },

  encryptionKey: env.ENCRYPTION_KEY ?? "",

  /** Shared secret the automation worker uses to authenticate to /api/worker/*. */
  workerSharedSecret: env.WORKER_SHARED_SECRET ?? "",

  automation: {
    enabled: env.AUTOMATION_ENABLED === "true",
    dryRun: env.AUTOMATION_DRY_RUN !== "false",
  },
} as const;

/** True when running entirely on sample data + mock AI. */
export const isDemoMode = !config.hasDatabase;
