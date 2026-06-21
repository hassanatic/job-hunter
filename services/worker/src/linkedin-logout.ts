import "./load-env.js";
import { rm } from "node:fs/promises";
import { workerConfig } from "./config.js";
import { closeLinkedIn, linkedinProfileDir } from "./browser/linkedin-session.js";
import { reportLinkedInStatus } from "./status.js";

/**
 * Wipe the worker's persistent LinkedIn profile and tell the web app it's
 * disconnected.  pnpm --filter @job-hunter/worker logout:linkedin
 * Run with the worker stopped (the profile dir is locked while in use).
 */
async function main() {
  await closeLinkedIn();
  const dir = linkedinProfileDir();
  await rm(dir, { recursive: true, force: true });
  console.log(`✓ Deleted LinkedIn profile at ${dir}`);

  if (workerConfig.workerSharedSecret) {
    try {
      await reportLinkedInStatus(false);
      console.log("✓ Reported disconnected to the web app.");
    } catch (e) {
      console.warn(`! Couldn't notify the web app: ${e instanceof Error ? e.message : e}`);
    }
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("✗ logout failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
