import type {
  Application,
  Claim,
  GeneratedDocument,
  Job,
  MasterProfile,
  Preferences,
  PreferenceSuggestion,
  StretchPolicy,
  ContactStatus,
  ApplicationStatus,
  OutcomeSignal,
} from "@job-hunter/shared";

/** Runtime record shapes (domain type + id + timestamps) used by the store. */

export interface CompanyRecord {
  id: string;
  name: string;
  website?: string;
  notes?: string;
}

export interface JobRecord extends Omit<Job, "id"> {
  id: string;
  companyId: string;
  createdAt: string;
}

export interface DocumentRecord extends Omit<GeneratedDocument, "id" | "atsScore"> {
  id: string;
  jobId: string;
  /** Overall ATS score (0–100). Full breakdown is computed on demand. */
  atsScore?: number;
  createdAt: string;
}

export interface ApplicationRecord extends Omit<Application, "id"> {
  id: string;
  createdAt: string;
}

export interface ContactRecord {
  id: string;
  companyId: string;
  name: string;
  role: string;
  profileUrl?: string;
  status: ContactStatus;
  lastTouchedAt: string;
}

export interface InterviewRecord {
  id: string;
  applicationId: string;
  company: string;
  title: string;
  scheduledAt: string;
  reminders: number[]; // minutes-before
  prepNotes?: string;
}

export interface ClaimLedgerRecord {
  id: string;
  companyId: string;
  applicationId: string;
  claim: Claim;
  createdAt: string;
}

export interface AppEvent {
  id: string;
  applicationId?: string;
  type: string;
  features: Record<string, unknown>;
  occurredAt: string;
}

/** A user's own Claude credential (entered in-app, stored encrypted). */
export type AiCredProvider = "api" | "subscription";
export interface ClaudeCredential {
  provider: AiCredProvider;
  secret: string;
}

/** Public metadata for a connected account (no secret). */
export interface ConnectedAccountMeta {
  kind: string; // "linkedin" | "google" | "email_smtp" | ...
  label?: string;
  status: string; // active | needs_attention | paused | revoked
  lastUsedAt?: string;
}

interface ConnectedAccountState {
  label?: string;
  secret: string;
  status: string;
  lastUsedAt?: string;
}

export interface AutomationTaskRow {
  id: string;
  userId: string;
  type: string;
  status: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface DemoState {
  userId: string;
  claudeCredential?: ClaudeCredential | null;
  connectedAccounts?: Record<string, ConnectedAccountState>;
  automationTasks?: AutomationTaskRow[];
  profile: MasterProfile;
  preferences: Preferences;
  stretchPolicy: StretchPolicy;
  companies: CompanyRecord[];
  jobs: JobRecord[];
  documents: DocumentRecord[];
  applications: ApplicationRecord[];
  contacts: ContactRecord[];
  interviews: InterviewRecord[];
  ledger: ClaimLedgerRecord[];
  suggestions: PreferenceSuggestion[];
  events: AppEvent[];
}

export type { ApplicationStatus, OutcomeSignal };
