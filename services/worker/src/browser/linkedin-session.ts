import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import type { BrowserContext, Page } from "playwright";
import { launchPersistentLinkedInContext } from "./context.js";

/**
 * Singleton LinkedIn browser session backed by a persistent on-disk Chromium
 * profile. The user logs in once (via `login:linkedin`); the cookies live in the
 * profile dir and survive across worker runs.
 *
 * `launchPersistentContext` takes an exclusive lock on the profile dir, so the
 * whole worker process shares ONE context here. A simple promise-chain mutex
 * serializes browser work — discovery and apply never drive the page at the same
 * time (which is also more human-like).
 */

/** Resolve the profile directory (absolute). Override with LINKEDIN_PROFILE_DIR. */
export function linkedinProfileDir(): string {
  const env = process.env.LINKEDIN_PROFILE_DIR?.trim();
  if (env) return isAbsolute(env) ? env : join(process.cwd(), env);
  return join(homedir(), ".job-hunter", "linkedin-profile");
}

let context: BrowserContext | null = null;
let opening: Promise<BrowserContext> | null = null;
let chain: Promise<unknown> = Promise.resolve();

async function open(headless?: boolean): Promise<BrowserContext> {
  if (context) return context;
  if (opening) return opening;
  opening = (async () => {
    const dir = linkedinProfileDir();
    mkdirSync(dir, { recursive: true });
    try {
      const { context: ctx } = await launchPersistentLinkedInContext({ userDataDir: dir, headless });
      ctx.once("close", () => {
        if (context === ctx) context = null;
      });
      context = ctx;
      return ctx;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/SingletonLock|ProcessSingleton|Failed to create a ProcessSingleton/i.test(msg)) {
        throw new Error(
          `LinkedIn profile is locked at ${dir} — another worker or login window is using it. ` +
            `Run only one at a time (stop the worker before \`login:linkedin\`).`,
        );
      }
      throw e;
    } finally {
      opening = null;
    }
  })();
  return opening;
}

/**
 * Run `fn` with a LinkedIn page, serialized against all other callers. Reuses the
 * persistent context's first tab so the warm, logged-in session is reused.
 */
export function withLinkedInPage<T>(
  fn: (page: Page, ctx: BrowserContext) => Promise<T>,
  opts: { headless?: boolean } = {},
): Promise<T> {
  const run = async () => {
    const ctx = await open(opts.headless);
    const page = ctx.pages()[0] ?? (await ctx.newPage());
    return fn(page, ctx);
  };
  // Run after the previous task settles (success OR failure), so one failure
  // doesn't wedge the queue.
  const result = chain.then(run, run);
  chain = result.catch(() => {});
  return result;
}

/**
 * PASSIVE check — inspects the page's CURRENT state without navigating. Safe to
 * call repeatedly while the user is typing into the login form (no refresh).
 */
export async function looksLoggedIn(page: Page): Promise<boolean> {
  const url = page.url();
  if (/\/(login|checkpoint|authwall|uas\/login|signup)/.test(url)) return false;
  if (/linkedin\.com\/(feed|in\/|jobs|mynetwork|messaging|notifications)/.test(url)) return true;
  // Fallback: the global nav only renders for authenticated sessions.
  return (await page.locator("#global-nav, .global-nav").count().catch(() => 0)) > 0;
}

/**
 * True when the profile has a live, logged-in LinkedIn session. NAVIGATES to the
 * feed — use for one-shot checks (scraper/apply/debug), NOT in a tight poll while
 * the user is interacting with the page (use `looksLoggedIn` for that).
 */
export async function isLoggedIn(page: Page): Promise<boolean> {
  await page
    .goto("https://www.linkedin.com/feed/", { waitUntil: "domcontentloaded", timeout: 30_000 })
    .catch(() => {});
  return looksLoggedIn(page);
}

/** Close the shared context (called on worker shutdown). */
export async function closeLinkedIn(): Promise<void> {
  const ctx = context;
  context = null;
  if (ctx) await ctx.close().catch(() => {});
}
