import { workerConfig } from "../config.js";
import { LimitAwareScheduler } from "../scheduler/limit-aware.js";

interface EnrichResponse {
  idle?: boolean;
  done?: boolean;
  failed?: boolean;
  limited?: boolean;
  resetAt?: string;
  message?: string;
  jobId?: string;
  title?: string;
  company?: string;
  fitScore?: number;
  error?: string;
}

/**
 * Background job-enrichment loop. Repeatedly asks the web app to run the REAL AI
 * analysis (parse + fit-vs-CV) on the next preliminary job and persist it. Gated
 * by the limit-aware scheduler: on a Claude limit it pauses the pipeline and
 * auto-resumes at the reported reset time. Runs alongside discovery/apply.
 */
export class EnrichRunner {
  private stopped = false;
  private scheduler = new LimitAwareScheduler();
  private log(m: string) {
    console.log(`[enrich ${new Date().toISOString()}] ${m}`);
  }
  private headers() {
    return { authorization: `Bearer ${workerConfig.workerSharedSecret}` };
  }

  private async next(): Promise<EnrichResponse> {
    const res = await fetch(`${workerConfig.webApiUrl}/api/worker/enrich/next`, { method: "POST", headers: this.headers() });
    if (!res.ok) throw new Error(`enrich/next → ${res.status}`);
    return (await res.json()) as EnrichResponse;
  }

  async runOnce(): Promise<"idle" | "processed" | "paused"> {
    if (!this.scheduler.canRun().ok) return "paused";

    let r: EnrichResponse;
    try {
      r = await this.next();
    } catch (e) {
      this.log(`error: ${e instanceof Error ? e.message : e}`);
      return "idle";
    }

    if (r.limited) {
      const resetAt = r.resetAt ? new Date(r.resetAt) : undefined;
      const until = this.scheduler.registerLimit({ resetAt, message: r.message ?? "Claude limit" });
      this.log(`Claude limit — pausing enrichment until ${new Date(until).toISOString()}`);
      return "paused";
    }
    if (r.done) {
      this.log(`✓ ${r.title} @ ${r.company} → fit ${r.fitScore}`);
      return "processed";
    }
    if (r.failed) {
      this.log(`✗ ${r.jobId}: ${r.error} (skipped)`);
      return "processed";
    }
    return "idle";
  }

  async start(): Promise<void> {
    if (!workerConfig.enrichmentEnabled) {
      this.log("enrichment disabled (set ENRICHMENT_ENABLED=true to run it).");
      return;
    }
    if (!workerConfig.workerSharedSecret) {
      this.log("WORKER_SHARED_SECRET not set — enrichment disabled.");
      return;
    }
    this.log(`enrichment up · web=${workerConfig.webApiUrl}`);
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
