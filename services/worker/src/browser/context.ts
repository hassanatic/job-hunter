import type { BrowserContext } from "playwright";
import type { StorageState } from "./session.js";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** Init script injected into every page to soften the automation fingerprint. */
async function applyStealth(context: BrowserContext) {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => undefined });
    Object.defineProperty(navigator, "languages", { get: () => ["en-US", "en"] });
    Object.defineProperty(navigator, "plugins", { get: () => [1, 2, 3] });
  });
}

/**
 * Launch a stealth-ish browser context. Playwright is lazy-imported so the
 * worker runs in dry-run without browser binaries installed. A realistic
 * user-agent, viewport, and locale reduce the automation fingerprint; a per-user
 * residential proxy can be added via `proxy`.
 *
 * For LinkedIn prefer `launchPersistentLinkedInContext` instead — it keeps a
 * real, persistent profile so the user logs in once and stays logged in, with no
 * cookie copying and no risk of invalidating their main browser session.
 */
export interface BrowserContextOptions {
  storageState?: StorageState | null;
  proxy?: { server: string; username?: string; password?: string };
  headless?: boolean;
}

export async function launchContext(opts: BrowserContextOptions = {}) {
  const { chromium } = await import("playwright");
  // Headful by default for LinkedIn (headless Chromium is more easily detected).
  // Override with WORKER_HEADLESS=true.
  const headless = opts.headless ?? process.env.WORKER_HEADLESS === "true";
  const browser = await chromium.launch({
    headless,
    proxy: opts.proxy,
    args: ["--disable-blink-features=AutomationControlled"],
  });
  const context = await browser.newContext({
    userAgent: USER_AGENT,
    viewport: { width: 1366, height: 900 },
    locale: "en-US",
    timezoneId: "Europe/Helsinki",
    storageState: (opts.storageState as never) ?? undefined,
  });
  await applyStealth(context);
  return { browser, context };
}

export interface PersistentContextOptions {
  /** On-disk directory holding the Chromium profile (cookies + storage). */
  userDataDir: string;
  proxy?: { server: string; username?: string; password?: string };
  headless?: boolean;
}

/**
 * Launch a PERSISTENT Chromium profile (`launchPersistentContext`). The profile
 * lives on disk at `userDataDir`, so a LinkedIn login done once survives across
 * runs — no cookie injection, no logging the user out of their real browser.
 * Returns just the context (the persistent context owns the browser; close the
 * context to shut it down).
 */
export async function launchPersistentLinkedInContext(opts: PersistentContextOptions) {
  const { chromium } = await import("playwright");
  const headless = opts.headless ?? process.env.WORKER_HEADLESS === "true";
  const context = await chromium.launchPersistentContext(opts.userDataDir, {
    headless,
    proxy: opts.proxy,
    args: ["--disable-blink-features=AutomationControlled"],
    userAgent: USER_AGENT,
    viewport: { width: 1366, height: 900 },
    locale: "en-US",
    timezoneId: "Europe/Helsinki",
  });
  await applyStealth(context);
  return { context };
}
