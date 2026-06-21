import type { AutomationTask, AutomationTaskType } from "@job-hunter/shared";

export interface FlowContext {
  /** When true, log intended actions but submit nothing. */
  dryRun: boolean;
  log: (msg: string) => void;
}

export interface FlowResult {
  status: "succeeded" | "failed" | "needs_review";
  detail?: string;
  /** Set when a captcha/checkpoint/2FA was detected — pauses the account. */
  needsReviewReason?: string;
}

export type Flow = (task: AutomationTask, ctx: FlowContext) => Promise<FlowResult>;

export type FlowRegistry = Partial<Record<AutomationTaskType, Flow>>;
