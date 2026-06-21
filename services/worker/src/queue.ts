import { randomUUID } from "node:crypto";
import type { AutomationResult, AutomationTask } from "@job-hunter/shared";

/**
 * Task queue contract. In production this is backed by the Postgres
 * `automation_tasks` table (claim with `FOR UPDATE SKIP LOCKED`); the demo
 * implementation below keeps a handful in memory so the runner is observable
 * without a database.
 */
export interface TaskQueue {
  claimNext(now?: Date): Promise<AutomationTask | null>;
  report(result: AutomationResult): Promise<void>;
  requeue(taskId: string, runAfter: Date): Promise<void>;
  pendingCount(): Promise<number>;
}

const DEMO_USER = "00000000-0000-0000-0000-000000000001";

export class InMemoryTaskQueue implements TaskQueue {
  private tasks: AutomationTask[];

  constructor() {
    this.tasks = [
      task("apply_company_site", { jobId: "job_4", applicationId: "app_5", formUrl: "https://shopify.com/careers/apply/123" }),
      task("linkedin_connect", { contactId: "ct_3", note: "Hi Dana — I admire Shopify's platform work and just applied for the Backend role. Would love to connect." }),
      task("linkedin_message", { contactId: "ct_1", message: "Thanks for connecting, Priya! Excited about the Stripe Full-Stack role — is the team focused on a particular part of the stack right now?" }),
    ];
  }

  async claimNext(now = new Date()): Promise<AutomationTask | null> {
    const t = this.tasks.find(
      (x) => x.status === "pending" && (!x.runAfter || new Date(x.runAfter).getTime() <= now.getTime()),
    );
    if (!t) return null;
    t.status = "running";
    return t;
  }

  async report(result: AutomationResult): Promise<void> {
    const t = this.tasks.find((x) => x.id === result.taskId);
    if (t) {
      t.status = result.status;
      t.result = result.result ?? null;
      t.lastError = result.error ?? null;
    }
  }

  async requeue(taskId: string, runAfter: Date): Promise<void> {
    const t = this.tasks.find((x) => x.id === taskId);
    if (t) {
      t.status = "pending";
      t.runAfter = runAfter.toISOString();
      t.attempts += 1;
    }
  }

  async pendingCount(): Promise<number> {
    return this.tasks.filter((x) => x.status === "pending").length;
  }
}

function task(type: AutomationTask["type"], payload: Record<string, unknown>): AutomationTask {
  return {
    id: randomUUID(),
    userId: DEMO_USER,
    connectedAccountId: null,
    type,
    status: "pending",
    payload,
    runAfter: null,
    attempts: 0,
    maxAttempts: 3,
    result: null,
    lastError: null,
  };
}
