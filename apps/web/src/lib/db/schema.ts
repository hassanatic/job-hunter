import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  pgEnum,
  index,
} from "drizzle-orm/pg-core";

/**
 * Drizzle schema — the production Postgres model. Multi-tenant: every domain row
 * carries `userId`. Rich/variable fields use jsonb validated by @job-hunter/shared
 * Zod schemas, so new options don't need migrations. Enable Supabase RLS on these
 * tables (policy: userId = auth.uid()) as defense-in-depth.
 */

export const applicationStatusEnum = pgEnum("application_status", [
  "draft", "queued", "applied", "viewed", "replied", "screen", "interview", "offer", "rejected", "withdrawn",
]);
export const outcomeEnum = pgEnum("outcome_signal", ["pending", "positive", "negative", "neutral"]);
export const taskStatusEnum = pgEnum("automation_task_status", [
  "pending", "scheduled", "running", "succeeded", "failed", "needs_review", "canceled",
]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
};

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  fullName: text("full_name"),
  ...timestamps,
});

export const masterProfiles = pgTable("master_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  // Full career graph (MasterProfileSchema).
  data: jsonb("data").notNull(),
  ...timestamps,
}, (t) => ({ userIdx: index("master_profiles_user_idx").on(t.userId) }));

export const connectedAccounts = pgTable("connected_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // ConnectedAccountKind
  status: text("status").notNull().default("active"),
  label: text("label"),
  // Envelope-encrypted session/cookies — never stored plaintext, never logged.
  encryptedSession: text("encrypted_session"),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  ...timestamps,
}, (t) => ({ userIdx: index("connected_accounts_user_idx").on(t.userId) }));

export const companies = pgTable("companies", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  website: text("website"),
  notes: text("notes"),
  ...timestamps,
}, (t) => ({ userIdx: index("companies_user_idx").on(t.userId) }));

export const jobs = pgTable("jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
  source: text("source").notNull().default("manual"),
  sourceUrl: text("source_url"),
  title: text("title").notNull(),
  companyName: text("company_name").notNull(),
  location: text("location"),
  descriptionRaw: text("description_raw").notNull(),
  parsedRequirements: jsonb("parsed_requirements"), // ParsedRequirements
  fitScore: integer("fit_score"),
  ...timestamps,
}, (t) => ({ userIdx: index("jobs_user_idx").on(t.userId) }));

export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  jobId: uuid("job_id").references(() => jobs.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // cv | cover_letter
  content: jsonb("content").notNull(), // GeneratedDocument
  atsScore: integer("ats_score"),
  pdfStorageKey: text("pdf_storage_key"),
  version: integer("version").notNull().default(1),
  ...timestamps,
}, (t) => ({ userIdx: index("documents_user_idx").on(t.userId) }));

export const applications = pgTable("applications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  jobId: uuid("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
  companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
  status: applicationStatusEnum("status").notNull().default("draft"),
  channel: text("channel").notNull().default("manual"),
  outcome: outcomeEnum("outcome").notNull().default("pending"),
  cvDocumentId: uuid("cv_document_id").references(() => documents.id, { onDelete: "set null" }),
  coverLetterDocumentId: uuid("cover_letter_document_id").references(() => documents.id, { onDelete: "set null" }),
  claimsSnapshot: jsonb("claims_snapshot").notNull().default([]),
  timeline: jsonb("timeline").notNull().default([]),
  appliedAt: timestamp("applied_at", { withTimezone: true }),
  notes: text("notes"),
  ...timestamps,
}, (t) => ({ userIdx: index("applications_user_idx").on(t.userId) }));

export const claimsLedger = pgTable("claims_ledger", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  companyId: uuid("company_id").references(() => companies.id, { onDelete: "cascade" }),
  applicationId: uuid("application_id").references(() => applications.id, { onDelete: "cascade" }),
  claim: jsonb("claim").notNull(), // Claim
  ...timestamps,
}, (t) => ({ userIdx: index("claims_ledger_user_idx").on(t.userId) }));

export const contacts = pgTable("contacts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  role: text("role"),
  profileUrl: text("profile_url"),
  status: text("status").notNull().default("identified"),
  ...timestamps,
}, (t) => ({ userIdx: index("contacts_user_idx").on(t.userId) }));

export const interviews = pgTable("interviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  applicationId: uuid("application_id").references(() => applications.id, { onDelete: "cascade" }),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
  calendarEventId: text("calendar_event_id"),
  reminders: jsonb("reminders").notNull().default([]),
  prepNotes: text("prep_notes"),
  ...timestamps,
}, (t) => ({ userIdx: index("interviews_user_idx").on(t.userId) }));

export const preferences = pgTable("preferences", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  data: jsonb("data").notNull(), // Preferences
  stretchPolicy: jsonb("stretch_policy").notNull(), // StretchPolicy
  ...timestamps,
});

export const preferenceSuggestions = pgTable("preference_suggestions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  data: jsonb("data").notNull(), // PreferenceSuggestion
  status: text("status").notNull().default("pending"),
  ...timestamps,
}, (t) => ({ userIdx: index("preference_suggestions_user_idx").on(t.userId) }));

export const automationTasks = pgTable("automation_tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  connectedAccountId: uuid("connected_account_id").references(() => connectedAccounts.id, { onDelete: "set null" }),
  type: text("type").notNull(),
  status: taskStatusEnum("status").notNull().default("pending"),
  payload: jsonb("payload").notNull().default({}),
  runAfter: timestamp("run_after", { withTimezone: true }),
  attempts: integer("attempts").notNull().default(0),
  maxAttempts: integer("max_attempts").notNull().default(3),
  result: jsonb("result"),
  lastError: text("last_error"),
  ...timestamps,
}, (t) => ({ userIdx: index("automation_tasks_user_idx").on(t.userId), statusIdx: index("automation_tasks_status_idx").on(t.status) }));

export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  applicationId: uuid("application_id").references(() => applications.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  // Feature + outcome attributes powering the learning loop.
  features: jsonb("features").notNull().default({}),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({ userIdx: index("events_user_idx").on(t.userId) }));
