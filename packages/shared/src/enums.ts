import { z } from "zod";

/**
 * Central enums shared across web, worker, and AI structured outputs.
 * Keep these as the single source of truth — DB enums and UI labels derive
 * from here so adding a value is a one-line change.
 */

export const SeniorityLevel = z.enum(["intern", "junior", "mid", "senior", "lead", "principal"]);
export type SeniorityLevel = z.infer<typeof SeniorityLevel>;

export const WorkArrangement = z.enum(["remote", "hybrid", "onsite"]);
export type WorkArrangement = z.infer<typeof WorkArrangement>;

export const EmploymentType = z.enum(["full_time", "part_time", "contract", "internship", "freelance"]);
export type EmploymentType = z.infer<typeof EmploymentType>;

/** Where a job came from / where we apply. New sources implement a JobSource provider. */
export const JobSource = z.enum(["manual", "linkedin", "indeed", "greenhouse", "lever", "workday", "company_site", "other"]);
export type JobSource = z.infer<typeof JobSource>;

/** The channel an application was submitted through. */
export const ApplyChannel = z.enum(["linkedin_easy_apply", "company_site", "email", "referral", "manual"]);
export type ApplyChannel = z.infer<typeof ApplyChannel>;

/** Application lifecycle — also drives the Kanban columns. Order matters. */
export const ApplicationStatus = z.enum([
  "draft", // documents being prepared
  "queued", // ready, waiting for automation/user to submit
  "applied",
  "viewed", // employer viewed
  "replied",
  "screen", // recruiter screen
  "interview",
  "offer",
  "rejected",
  "withdrawn",
]);
export type ApplicationStatus = z.infer<typeof ApplicationStatus>;

/** Coarse outcome bucket used by the learning loop. */
export const OutcomeSignal = z.enum(["pending", "positive", "negative", "neutral"]);
export type OutcomeSignal = z.infer<typeof OutcomeSignal>;

export const DocumentKind = z.enum(["cv", "cover_letter"]);
export type DocumentKind = z.infer<typeof DocumentKind>;

/** Kinds of accounts a user can connect. */
export const ConnectedAccountKind = z.enum(["linkedin", "google", "indeed", "email_smtp", "other"]);
export type ConnectedAccountKind = z.infer<typeof ConnectedAccountKind>;

export const ConnectedAccountStatus = z.enum(["active", "needs_attention", "paused", "revoked"]);
export type ConnectedAccountStatus = z.infer<typeof ConnectedAccountStatus>;

/** Worker task types. New automation flows add a value + a flow handler. */
export const AutomationTaskType = z.enum([
  "apply_company_site",
  "linkedin_easy_apply",
  "linkedin_connect",
  "linkedin_message",
  "scrape_job",
  "find_contacts",
]);
export type AutomationTaskType = z.infer<typeof AutomationTaskType>;

export const AutomationTaskStatus = z.enum([
  "pending",
  "scheduled", // waiting for human-speed run_after window
  "running",
  "succeeded",
  "failed",
  "needs_review", // captcha/checkpoint — paused for the user
  "canceled",
]);
export type AutomationTaskStatus = z.infer<typeof AutomationTaskStatus>;

/** Outreach contact lifecycle. */
export const ContactStatus = z.enum([
  "identified",
  "queued",
  "connection_sent",
  "connected",
  "messaged",
  "replied_positive",
  "replied_negative",
  "no_response",
]);
export type ContactStatus = z.infer<typeof ContactStatus>;
