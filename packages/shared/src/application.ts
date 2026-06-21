import { z } from "zod";
import { ApplicationStatus, ApplyChannel, OutcomeSignal } from "./enums";
import { ClaimSchema } from "./document";

/** A timeline event on an application — drives the per-company activity feed. */
export const TimelineEventSchema = z.object({
  at: z.string(), // ISO timestamp
  type: z.string(), // e.g. "status_changed", "document_generated", "email_received"
  message: z.string(),
  meta: z.record(z.unknown()).optional(),
});
export type TimelineEvent = z.infer<typeof TimelineEventSchema>;

export const ApplicationSchema = z.object({
  id: z.string().uuid().optional(),
  jobId: z.string().uuid(),
  companyId: z.string().uuid().optional(),
  status: ApplicationStatus.default("draft"),
  channel: ApplyChannel.default("manual"),
  outcome: OutcomeSignal.default("pending"),
  cvDocumentId: z.string().uuid().optional(),
  coverLetterDocumentId: z.string().uuid().optional(),
  /** Snapshot of all claims made on this application (mirrors the ledger). */
  claimsSnapshot: z.array(ClaimSchema).default([]),
  timeline: z.array(TimelineEventSchema).default([]),
  appliedAt: z.string().nullable().default(null),
  lastActivityAt: z.string().optional(),
  notes: z.string().optional(),
});
export type Application = z.infer<typeof ApplicationSchema>;

/** Ordered Kanban columns derived from the status enum. */
export const KANBAN_COLUMNS: { status: z.infer<typeof ApplicationStatus>; label: string }[] = [
  { status: "draft", label: "Draft" },
  { status: "queued", label: "Queued" },
  { status: "applied", label: "Applied" },
  { status: "viewed", label: "Viewed" },
  { status: "replied", label: "Replied" },
  { status: "screen", label: "Screen" },
  { status: "interview", label: "Interview" },
  { status: "offer", label: "Offer" },
  { status: "rejected", label: "Rejected" },
];
