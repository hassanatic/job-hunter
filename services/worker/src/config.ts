/** Worker runtime config (env-driven). Conservative + dry-run by default. */
const env = process.env;

export const workerConfig = {
  /** Master kill-switch — when false the runner idles and touches nothing. */
  automationEnabled: env.AUTOMATION_ENABLED === "true",
  /**
   * Background AI enrichment (real fit-vs-CV scoring of imported jobs). OFF by
   * default — it's token-heavy and low-value once we tailor (tailored CVs score
   * high regardless). Enable with ENRICHMENT_ENABLED=true.
   */
  enrichmentEnabled: env.ENRICHMENT_ENABLED === "true",
  /**
   * Actually click "Submit application" on real apply forms. OFF by default —
   * the worker fills everything and stops at the final review (needs_review) so
   * you can eyeball it. Flip to true only when you trust the flow.
   */
  autoSubmit: env.AUTOMATION_AUTO_SUBMIT === "true",
  /** Dry-run logs intended actions without submitting anything. */
  dryRun: env.AUTOMATION_DRY_RUN !== "false",
  /** How often to poll the queue (ms). */
  pollIntervalMs: Number(env.WORKER_POLL_INTERVAL_MS ?? 15_000),
  /** Human-speed jitter window between actions (seconds). */
  jitter: {
    minSeconds: Number(env.WORKER_JITTER_MIN ?? 30),
    maxSeconds: Number(env.WORKER_JITTER_MAX ?? 300),
  },
  databaseUrl: env.DATABASE_URL ?? "",
  workerSharedSecret: env.WORKER_SHARED_SECRET ?? "",
  /** Web app base URL the worker calls for /api/worker/* (claim, import-jobs). */
  webApiUrl: env.WEB_API_URL ?? "http://localhost:3000",
  /** How often to poll for LinkedIn discovery tasks (ms). */
  discoveryPollMs: Number(env.WORKER_DISCOVERY_POLL_MS ?? 20_000),
  /**
   * How many top cards per location to open for the FULL job description during
   * discovery (the rest keep the card snippet). The full JD is re-fetched +
   * re-parsed at apply time anyway, so this stays small to keep scraping fast.
   */
  discoveryJdLimit: Number(env.WORKER_DISCOVERY_JD_LIMIT ?? 6),
} as const;
