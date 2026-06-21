import { workerConfig } from "../config.js";
import { reportLinkedInStatus } from "../status.js";
import { sampleJobs, type DiscoveredJob } from "./sample.js";
import { NotLoggedInError, scrapeLinkedInJobs } from "./linkedin-scraper.js";

interface ClaimResponse {
  task: { id: string; userId: string } | null;
  /** Legacy cookie path; null in persistent-profile mode (the profile holds the session). */
  liAt: string | null;
  preferences: { tracks?: { label: string; enabled: boolean }[]; locations?: string[] } | null;
}

/**
 * Polls the web app for LinkedIn discovery tasks, scrapes matches (or returns
 * sample jobs in dry-run / when no session), and submits them back to be parsed
 * + scored under the user's account.
 */
export class DiscoveryRunner {
  private stopped = false;
  private log(m: string) {
    console.log(`[discovery ${new Date().toISOString()}] ${m}`);
  }

  private headers(json = false) {
    return {
      authorization: `Bearer ${workerConfig.workerSharedSecret}`,
      ...(json ? { "content-type": "application/json" } : {}),
    };
  }

  private async claim(): Promise<ClaimResponse> {
    const res = await fetch(`${workerConfig.webApiUrl}/api/worker/claim`, { method: "POST", headers: this.headers() });
    if (!res.ok) throw new Error(`claim → ${res.status}`);
    return (await res.json()) as ClaimResponse;
  }

  private async submit(taskId: string, userId: string, jobs: DiscoveredJob[]): Promise<number> {
    const res = await fetch(`${workerConfig.webApiUrl}/api/worker/import-jobs`, {
      method: "POST",
      headers: this.headers(true),
      body: JSON.stringify({ taskId, userId, jobs }),
    });
    if (!res.ok) throw new Error(`import-jobs → ${res.status}`);
    const body = (await res.json()) as { imported?: number };
    return body.imported ?? 0;
  }

  async runOnce(): Promise<"idle" | "processed"> {
    let claim: ClaimResponse;
    try {
      claim = await this.claim();
    } catch (e) {
      this.log(`claim error: ${e instanceof Error ? e.message : e}`);
      return "idle";
    }
    if (!claim.task) return "idle";

    const { task, preferences } = claim;
    this.log(`discovery task ${task.id} for user ${task.userId}`);

    let jobs: DiscoveredJob[];
    if (workerConfig.dryRun) {
      this.log(`  [dry-run] returning sample jobs`);
      jobs = sampleJobs(preferences ?? {});
    } else {
      try {
        // Uses the worker's persistent logged-in profile — no cookie needed.
        jobs = await scrapeLinkedInJobs(preferences ?? {}, (m) => this.log("  " + m));
      } catch (e) {
        if (e instanceof NotLoggedInError) {
          this.log(`  ${e.message}`);
          await reportLinkedInStatus(false).catch(() => {});
        } else {
          this.log(`  scrape error: ${e instanceof Error ? e.message : e}`);
        }
        jobs = [];
      }
    }

    try {
      const imported = await this.submit(task.id, task.userId, jobs);
      this.log(`imported ${imported} job(s)`);
    } catch (e) {
      this.log(`submit error: ${e instanceof Error ? e.message : e}`);
    }
    return "processed";
  }

  async start(): Promise<void> {
    if (!workerConfig.workerSharedSecret) {
      this.log("WORKER_SHARED_SECRET not set — discovery disabled.");
      return;
    }
    this.log(`discovery up · web=${workerConfig.webApiUrl} · dryRun=${workerConfig.dryRun} · poll=${workerConfig.discoveryPollMs}ms`);
    while (!this.stopped) {
      try {
        let outcome = await this.runOnce();
        while (outcome === "processed") outcome = await this.runOnce();
      } catch (e) {
        this.log(`loop error: ${e instanceof Error ? e.message : e}`);
      }
      await new Promise((r) => setTimeout(r, workerConfig.discoveryPollMs));
    }
  }

  stop() {
    this.stopped = true;
  }
}
