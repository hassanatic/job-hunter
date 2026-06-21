import "./load-env.js";
import { workerConfig } from "./config.js";
import { closeLinkedIn, isLoggedIn, looksLoggedIn, linkedinProfileDir, withLinkedInPage } from "./browser/linkedin-session.js";
import { reportLinkedInStatus } from "./status.js";

/**
 * One-time LinkedIn login into the worker's PERSISTENT profile.
 *
 *   pnpm --filter @job-hunter/worker login:linkedin
 *
 * Opens a real Chromium window using the on-disk profile, waits for you to log in
 * (handles 2FA / checkpoints — you drive the browser), then persists the session
 * to disk and tells the web app LinkedIn is connected. Run this with the worker
 * STOPPED (the profile dir is locked to one process).
 */
const TIMEOUT_MS = Number(process.env.LOGIN_TIMEOUT_MS ?? 5 * 60_000);

async function main() {
  const dir = linkedinProfileDir();
  console.log(`→ LinkedIn login · profile: ${dir}`);
  console.log("→ Opening a browser window. Log into LinkedIn there — I'll wait.\n");

  const ok = await withLinkedInPage(
    async (page) => {
      // One-shot probe: already logged in from a previous run? (this navigates)
      if (await isLoggedIn(page)) return true;

      // Land on the login form ONCE, then watch passively — never re-navigate
      // while the user is typing (that was the "tab keeps refreshing" bug).
      await page
        .goto("https://www.linkedin.com/login", { waitUntil: "domcontentloaded", timeout: 30_000 })
        .catch(() => {});
      console.log("   Waiting for you to finish logging in… (the page won't refresh on its own)");

      const deadline = Date.now() + TIMEOUT_MS;
      let lastUrl = "";
      while (Date.now() < deadline) {
        const url = page.url();
        if (url !== lastUrl) {
          console.log(`   …at ${url.replace(/\?.*$/, "")}`);
          lastUrl = url;
        }
        if (await looksLoggedIn(page)) return true; // passive — no navigation
        await page.waitForTimeout(2_000);
      }
      return false;
    },
    { headless: false }, // login is always headful — the user must interact
  );

  if (!ok) {
    console.error("\n✗ Not logged in before the timeout. Re-run and complete login in the window.");
    await closeLinkedIn();
    process.exit(1);
  }

  console.log("\n✓ Logged in — session saved to the persistent profile.");

  // Tell the web app LinkedIn is connected (gates Find jobs / Auto-apply).
  if (workerConfig.workerSharedSecret) {
    try {
      const res = await reportLinkedInStatus(true);
      console.log(`✓ Reported connected to web app${res.user ? ` (user ${res.user})` : ""}.`);
    } catch (e) {
      console.warn(`! Logged in locally, but couldn't notify the web app: ${e instanceof Error ? e.message : e}`);
      console.warn(`  (Is the web app running at ${workerConfig.webApiUrl}? The session is still saved.)`);
    }
  } else {
    console.warn("! WORKER_SHARED_SECRET not set — skipped notifying the web app.");
  }

  await closeLinkedIn();
  console.log("\nDone. Start the worker to run the discovery/apply loop.");
  process.exit(0);
}

main().catch(async (err) => {
  console.error("✗ login failed:", err instanceof Error ? err.message : err);
  await closeLinkedIn();
  process.exit(1);
});
