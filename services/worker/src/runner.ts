import type { AutomationResult, AutomationTask } from "@job-hunter/shared";
import { workerConfig } from "./config.js";
import { flows, HUMAN_SPEED_TASKS } from "./flows/index.js";
import type { FlowContext } from "./flows/types.js";
import { HumanSpeedScheduler } from "./scheduler/human-speed.js";
import { LimitAwareScheduler, isLimitError } from "./scheduler/limit-aware.js";
import type { TaskQueue } from "./queue.js";

/**
 * The worker loop. Pulls tasks and routes each to the correct scheduler:
 *  • LinkedIn connect/message → HUMAN-SPEED (caps, jitter, working hours).
 *  • Applying (company site / Easy Apply) → LIMIT-AWARE (runs fast, pauses on a
 *    Claude limit and auto-resumes at reset).
 * Circuit-breaker: a flow returning `needs_review` (captcha/checkpoint) leaves
 * the task paused for the user instead of retrying blindly.
 */
export class Runner {
  private humanSpeed = new HumanSpeedScheduler(
    { linkedinConnections: 8, linkedinMessages: 10 },
    { timezone: "UTC", startHour: 0, endHour: 24, daysOfWeek: [0, 1, 2, 3, 4, 5, 6] }, // demo: always open
  );
  private limitAware = new LimitAwareScheduler();
  private stopped = false;

  constructor(private readonly queue: TaskQueue) {}

  private log(msg: string) {
    console.log(`[worker ${new Date().toISOString()}] ${msg}`);
  }

  async runOnce(now = new Date()): Promise<"idle" | "processed" | "deferred"> {
    const task = await this.queue.claimNext(now);
    if (!task) return "idle";

    const human = HUMAN_SPEED_TASKS.has(task.type);

    // Gate by the appropriate scheduler.
    if (human) {
      const kind = task.type === "linkedin_connect" ? "connection" : "message";
      const verdict = this.humanSpeed.canRun(task.userId, kind, now);
      if (!verdict.ok) {
        const retryAt = new Date(verdict.retryAt ?? now.getTime() + 60_000);
        this.log(`defer ${task.type} (${verdict.reason}) → retry ${retryAt.toISOString()}`);
        await this.queue.requeue(task.id!, retryAt);
        return "deferred";
      }
    } else {
      const verdict = this.limitAware.canRun(now);
      if (!verdict.ok) {
        const retryAt = new Date(verdict.retryAt ?? now.getTime() + 60_000);
        this.log(`defer apply (${verdict.reason}) → retry ${retryAt.toISOString()}`);
        await this.queue.requeue(task.id!, retryAt);
        return "deferred";
      }
    }

    const result = await this.execute(task, now);
    await this.queue.report(result);

    // Record human-speed usage only on a real send.
    if (human && result.status === "succeeded") {
      this.humanSpeed.record(task.userId, task.type === "linkedin_connect" ? "connection" : "message", now);
    }
    return "processed";
  }

  private async execute(task: AutomationTask, now: Date): Promise<AutomationResult> {
    const flow = flows[task.type];
    if (!flow) {
      return { taskId: task.id!, status: "failed", error: `no flow registered for ${task.type}` };
    }
    const ctx: FlowContext = { dryRun: workerConfig.dryRun, log: (m) => this.log(m) };
    try {
      const r = await flow(task, ctx);
      if (r.status === "needs_review") {
        this.log(`⚠ needs review (${r.needsReviewReason}) — pausing task ${task.id}`);
      }
      return { taskId: task.id!, status: r.status, result: r.detail ? { detail: r.detail } : undefined, needsReviewReason: r.needsReviewReason };
    } catch (err: unknown) {
      // A Claude limit during the (real) generate step pauses the whole apply pipeline.
      if (isLimitError(err)) {
        const resumeAt = this.limitAware.registerLimit({ resetAt: err.resetAt, message: err.message }, now);
        await this.queue.requeue(task.id!, new Date(resumeAt));
        this.log(`Claude limit — apply pipeline paused until ${new Date(resumeAt).toISOString()}`);
        return { taskId: task.id!, status: "scheduled", error: "llm_limit" };
      }
      return { taskId: task.id!, status: "failed", error: err instanceof Error ? err.message : String(err) };
    }
  }

  /** Long-running poll loop. */
  async start(): Promise<void> {
    if (!workerConfig.automationEnabled) {
      this.log("AUTOMATION_ENABLED is false — idling (kill-switch engaged). Set it true to process tasks.");
    }
    this.log(`worker up · dryRun=${workerConfig.dryRun} · poll=${workerConfig.pollIntervalMs}ms`);
    while (!this.stopped) {
      try {
        if (workerConfig.automationEnabled) {
          let outcome = await this.runOnce();
          // Drain ready tasks quickly, then sleep.
          while (outcome === "processed") outcome = await this.runOnce();
        }
      } catch (err) {
        this.log(`loop error: ${err instanceof Error ? err.message : String(err)}`);
      }
      await new Promise((r) => setTimeout(r, workerConfig.pollIntervalMs));
    }
  }

  stop() {
    this.stopped = true;
  }
}
