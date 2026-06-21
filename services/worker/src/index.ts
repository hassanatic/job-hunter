import "./load-env.js";
import { InMemoryTaskQueue } from "./queue.js";
import { Runner } from "./runner.js";
import { DiscoveryRunner } from "./discovery/index.js";
import { ApplyRunner } from "./apply/index.js";
import { EnrichRunner } from "./enrich/index.js";
import { closeLinkedIn } from "./browser/linkedin-session.js";

/**
 * Worker entrypoint. Runs the automation loops concurrently:
 *  - Runner: local browser-automation queue (outreach, legacy tasks).
 *  - DiscoveryRunner: polls the web app for LinkedIn job-discovery tasks.
 *  - ApplyRunner: polls for prepared apply tasks and submits Easy Apply.
 *  - EnrichRunner: background real-AI analysis of preliminary jobs (limit-aware).
 */
async function main() {
  const runner = new Runner(new InMemoryTaskQueue());
  const discovery = new DiscoveryRunner();
  const apply = new ApplyRunner();
  const enrich = new EnrichRunner();

  const shutdown = () => {
    console.log("\n[worker] shutting down…");
    runner.stop();
    discovery.stop();
    apply.stop();
    enrich.stop();
    void closeLinkedIn().finally(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await Promise.all([runner.start(), discovery.start(), apply.start(), enrich.start()]);
}

main().catch((err) => {
  console.error("[worker] fatal:", err);
  process.exit(1);
});
