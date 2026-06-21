import "server-only";
import { randomUUID } from "node:crypto";
import type {
  ApplicationStatus,
  Claim,
  MasterProfile,
  Preferences,
  PreferenceSuggestion,
  StretchPolicy,
} from "@job-hunter/shared";
import { config } from "@/lib/config";
import { buildDemoState } from "./demo-data";
import type {
  AppEvent,
  ApplicationRecord,
  ClaimLedgerRecord,
  ClaudeCredential,
  CompanyRecord,
  ConnectedAccountMeta,
  ContactRecord,
  DemoState,
  DocumentRecord,
  InterviewRecord,
  JobRecord,
} from "./types";

export type { ClaudeCredential, AiCredProvider, ConnectedAccountMeta } from "./types";

/**
 * DataStore — the repository contract used everywhere. Two implementations sit
 * behind it: an in-memory store (demo mode) and a Drizzle/Postgres store
 * (`drizzle-store.ts`). The selector at the bottom picks one by env, so callers
 * just `import { store }` and `await` — no knowledge of the backend.
 */
export interface DataStore {
  getProfile(): Promise<MasterProfile>;
  setProfile(p: MasterProfile): Promise<MasterProfile>;
  getPreferences(): Promise<Preferences>;
  setPreferences(p: Preferences): Promise<Preferences>;
  getStretchPolicy(): Promise<StretchPolicy>;
  setStretchPolicy(p: StretchPolicy): Promise<StretchPolicy>;

  listCompanies(): Promise<CompanyRecord[]>;
  getCompany(id: string): Promise<CompanyRecord | undefined>;
  upsertCompanyByName(name: string): Promise<CompanyRecord>;

  listJobs(): Promise<JobRecord[]>;
  getJob(id: string): Promise<JobRecord | undefined>;
  createJob(input: Omit<JobRecord, "id" | "createdAt">): Promise<JobRecord>;
  updateJob(id: string, patch: Partial<JobRecord>): Promise<JobRecord | undefined>;

  listDocuments(jobId?: string): Promise<DocumentRecord[]>;
  getDocument(id: string): Promise<DocumentRecord | undefined>;
  createDocument(input: Omit<DocumentRecord, "id" | "createdAt">): Promise<DocumentRecord>;
  setDocumentTemplate(documentId: string, templateId: string): Promise<void>;

  listApplications(): Promise<ApplicationRecord[]>;
  getApplication(id: string): Promise<ApplicationRecord | undefined>;
  listApplicationsByCompany(companyId: string): Promise<ApplicationRecord[]>;
  createApplication(input: Omit<ApplicationRecord, "id" | "createdAt">): Promise<ApplicationRecord>;
  updateApplication(id: string, patch: Partial<ApplicationRecord>): Promise<ApplicationRecord | undefined>;
  setApplicationStatus(id: string, status: ApplicationStatus): Promise<ApplicationRecord | undefined>;

  addClaims(companyId: string, applicationId: string, claims: Claim[]): Promise<void>;
  listClaimsByCompany(companyId: string): Promise<ClaimLedgerRecord[]>;
  listLedger(): Promise<ClaimLedgerRecord[]>;

  listContacts(): Promise<ContactRecord[]>;
  listContactsByCompany(companyId: string): Promise<ContactRecord[]>;
  listInterviews(): Promise<InterviewRecord[]>;

  listSuggestions(): Promise<PreferenceSuggestion[]>;
  resolveSuggestion(label: string, accepted: boolean): Promise<void>;

  addEvent(e: Omit<AppEvent, "id" | "occurredAt">): Promise<void>;
  listEvents(): Promise<AppEvent[]>;

  /** The current user's own Claude credential (stored encrypted in DB mode). */
  getClaudeCredential(): Promise<ClaudeCredential | null>;
  setClaudeCredential(cred: ClaudeCredential): Promise<void>;
  clearClaudeCredential(): Promise<void>;

  /** Connected external accounts (LinkedIn, etc.) — secret stored encrypted. */
  listConnectedAccounts(): Promise<ConnectedAccountMeta[]>;
  connectAccount(kind: string, label: string | null, secret: string): Promise<void>;
  getAccountSecret(kind: string): Promise<string | null>;
  disconnectAccount(kind: string): Promise<void>;

  /** Queue a background automation task (e.g. LinkedIn job discovery) for the user. */
  enqueueAutomationTask(type: string, payload?: Record<string, unknown>): Promise<{ id: string }>;
}

// ───────────────────────── In-memory implementation ─────────────────────────
const g = globalThis as unknown as { __jobHunterState?: DemoState };
function state(): DemoState {
  if (!g.__jobHunterState) g.__jobHunterState = buildDemoState();
  return g.__jobHunterState;
}
const nowIso = () => new Date().toISOString();

export const inMemoryStore: DataStore = {
  async getProfile() {
    return state().profile;
  },
  async setProfile(p) {
    state().profile = p;
    return p;
  },
  async getPreferences() {
    return state().preferences;
  },
  async setPreferences(p) {
    state().preferences = p;
    return p;
  },
  async getStretchPolicy() {
    return state().stretchPolicy;
  },
  async setStretchPolicy(p) {
    state().stretchPolicy = p;
    return p;
  },

  async listCompanies() {
    return state().companies;
  },
  async getCompany(id) {
    return state().companies.find((c) => c.id === id);
  },
  async upsertCompanyByName(name) {
    const existing = state().companies.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (existing) return existing;
    const created: CompanyRecord = { id: `cmp_${randomUUID().slice(0, 8)}`, name };
    state().companies.push(created);
    return created;
  },

  async listJobs() {
    return [...state().jobs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async getJob(id) {
    return state().jobs.find((j) => j.id === id);
  },
  async createJob(input) {
    const job: JobRecord = { ...input, id: `job_${randomUUID().slice(0, 8)}`, createdAt: nowIso() };
    state().jobs.push(job);
    return job;
  },
  async updateJob(id, patch) {
    const job = state().jobs.find((j) => j.id === id);
    if (job) Object.assign(job, patch);
    return job;
  },

  async listDocuments(jobId) {
    return state().documents.filter((d) => (jobId ? d.jobId === jobId : true));
  },
  async getDocument(id) {
    return state().documents.find((d) => d.id === id);
  },
  async createDocument(input) {
    const doc: DocumentRecord = { ...input, id: `doc_${randomUUID().slice(0, 8)}`, createdAt: nowIso() };
    state().documents.push(doc);
    return doc;
  },
  async setDocumentTemplate(documentId, templateId) {
    const doc = state().documents.find((d) => d.id === documentId);
    if (doc) doc.templateId = templateId;
  },

  async listApplications() {
    return [...state().applications].sort((a, b) =>
      (b.lastActivityAt ?? b.createdAt).localeCompare(a.lastActivityAt ?? a.createdAt),
    );
  },
  async getApplication(id) {
    return state().applications.find((a) => a.id === id);
  },
  async listApplicationsByCompany(companyId) {
    return state().applications.filter((a) => a.companyId === companyId);
  },
  async createApplication(input) {
    const app: ApplicationRecord = { ...input, id: `app_${randomUUID().slice(0, 8)}`, createdAt: nowIso() };
    state().applications.push(app);
    return app;
  },
  async updateApplication(id, patch) {
    const app = state().applications.find((a) => a.id === id);
    if (app) Object.assign(app, patch, { lastActivityAt: nowIso() });
    return app;
  },
  async setApplicationStatus(id, status) {
    const app = state().applications.find((a) => a.id === id);
    if (!app) return undefined;
    app.status = status;
    app.lastActivityAt = nowIso();
    app.timeline = [...app.timeline, { at: nowIso(), type: "status_changed", message: `Moved to ${status}` }];
    if (status === "applied" && !app.appliedAt) app.appliedAt = nowIso();
    return app;
  },

  async addClaims(companyId, applicationId, claims) {
    for (const claim of claims) {
      state().ledger.push({ id: `cl_${randomUUID().slice(0, 8)}`, companyId, applicationId, claim, createdAt: nowIso() });
    }
  },
  async listClaimsByCompany(companyId) {
    return state().ledger.filter((l) => l.companyId === companyId);
  },
  async listLedger() {
    return state().ledger;
  },

  async listContacts() {
    return state().contacts;
  },
  async listContactsByCompany(companyId) {
    return state().contacts.filter((c) => c.companyId === companyId);
  },
  async listInterviews() {
    return [...state().interviews].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  },

  async listSuggestions() {
    return state().suggestions.filter((s) => s.status === "pending");
  },
  async resolveSuggestion(label, accepted) {
    const s = state().suggestions.find((x) => x.label === label);
    if (s) s.status = accepted ? "accepted" : "rejected";
  },

  async addEvent(e) {
    state().events.push({ ...e, id: `ev_${randomUUID().slice(0, 8)}`, occurredAt: nowIso() });
  },
  async listEvents() {
    return state().events;
  },

  async getClaudeCredential() {
    return state().claudeCredential ?? null;
  },
  async setClaudeCredential(cred) {
    state().claudeCredential = cred;
  },
  async clearClaudeCredential() {
    state().claudeCredential = null;
  },

  async listConnectedAccounts() {
    const m = state().connectedAccounts ?? {};
    return Object.entries(m).map(([kind, v]) => ({ kind, label: v.label, status: v.status, lastUsedAt: v.lastUsedAt }));
  },
  async connectAccount(kind, label, secret) {
    const m = (state().connectedAccounts ??= {});
    m[kind] = { label: label ?? undefined, secret, status: "active", lastUsedAt: nowIso() };
  },
  async getAccountSecret(kind) {
    return state().connectedAccounts?.[kind]?.secret ?? null;
  },
  async disconnectAccount(kind) {
    const m = state().connectedAccounts;
    if (m) delete m[kind];
  },
  async enqueueAutomationTask(type, payload = {}) {
    const id = `task_${randomUUID().slice(0, 8)}`;
    (state().automationTasks ??= []).push({ id, userId: state().userId, type, status: "pending", payload, createdAt: nowIso() });
    return { id };
  },
};

// ───────────────────────────── Selector ─────────────────────────────
import { drizzleStore } from "./drizzle-store";

export const store: DataStore = config.hasDatabase ? drizzleStore : inMemoryStore;
