import { z } from "zod";
import { AutomationTaskStatus, AutomationTaskType } from "./enums";

/** A unit of browser-automation work the worker pulls from the queue. */
export const AutomationTaskSchema = z.object({
  id: z.string().uuid().optional(),
  userId: z.string().uuid(),
  connectedAccountId: z.string().uuid().nullable().default(null),
  type: AutomationTaskType,
  status: AutomationTaskStatus.default("pending"),
  /** Type-specific payload (jobId, contactId, formData, …). Validated per flow. */
  payload: z.record(z.unknown()).default({}),
  /** Earliest time the human-speed scheduler may run this. */
  runAfter: z.string().nullable().default(null),
  attempts: z.number().int().min(0).default(0),
  maxAttempts: z.number().int().min(1).default(3),
  result: z.record(z.unknown()).nullable().default(null),
  lastError: z.string().nullable().default(null),
});
export type AutomationTask = z.infer<typeof AutomationTaskSchema>;

/** Result the worker reports back after attempting a task. */
export const AutomationResultSchema = z.object({
  taskId: z.string().uuid(),
  status: AutomationTaskStatus,
  result: z.record(z.unknown()).optional(),
  error: z.string().optional(),
  /** Set when a captcha/checkpoint was hit so the user gets alerted. */
  needsReviewReason: z.string().optional(),
});
export type AutomationResult = z.infer<typeof AutomationResultSchema>;
