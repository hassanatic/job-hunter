import "server-only";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import {
  DEFAULT_PREFERENCES,
  DEFAULT_STRETCH_POLICY,
  MasterProfileSchema,
  type MasterProfile,
  type ParsedRequirements,
  type Preferences,
  type PreferenceSuggestion,
  type ResumeContent,
  type StretchPolicy,
} from "@job-hunter/shared";
import { getDb, schema } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth/current-user";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import type { DataStore } from "./index";
import type {
  AiCredProvider,
  AppEvent,
  ApplicationRecord,
  ClaimLedgerRecord,
  CompanyRecord,
  ContactRecord,
  DocumentRecord,
  InterviewRecord,
  JobRecord,
} from "./types";

const ensured = new Set<string>();

/** Resolve the current user id, ensuring a `public.users` row exists (FK target). */
async function uid(): Promise<string> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not authenticated.");
  if (!ensured.has(user.id)) {
    await getDb()
      .insert(schema.users)
      .values({ id: user.id, email: user.email, fullName: user.fullName })
      .onConflictDoNothing();
    ensured.add(user.id);
  }
  return user.id;
}

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : undefined);

// ── row → record mappers ──
function toJob(r: typeof schema.jobs.$inferSelect): JobRecord {
  const req = (r.parsedRequirements as ParsedRequirements | null) ?? undefined;
  return {
    id: r.id,
    companyId: r.companyId ?? "",
    source: r.source as JobRecord["source"],
    sourceUrl: r.sourceUrl ?? undefined,
    company: r.companyName,
    title: r.title,
    location: r.location ?? undefined,
    workArrangement: req?.workArrangement ?? undefined,
    descriptionRaw: r.descriptionRaw,
    parsedRequirements: req,
    fitScore: r.fitScore ?? undefined,
    createdAt: r.createdAt.toISOString(),
  };
}

function toDoc(r: typeof schema.documents.$inferSelect): DocumentRecord {
  const content = (r.content as { resume?: ResumeContent; coverLetterBody?: string; templateId?: string }) ?? {};
  return {
    id: r.id,
    jobId: r.jobId ?? "",
    kind: r.kind as DocumentRecord["kind"],
    resume: content.resume,
    coverLetterBody: content.coverLetterBody,
    templateId: content.templateId ?? "ats-clean",
    atsScore: r.atsScore ?? undefined,
    pdfStorageKey: r.pdfStorageKey ?? undefined,
    version: r.version,
    createdAt: r.createdAt.toISOString(),
  };
}

function toApp(r: typeof schema.applications.$inferSelect): ApplicationRecord {
  return {
    id: r.id,
    jobId: r.jobId,
    companyId: r.companyId ?? undefined,
    status: r.status,
    channel: r.channel as ApplicationRecord["channel"],
    outcome: r.outcome,
    cvDocumentId: r.cvDocumentId ?? undefined,
    coverLetterDocumentId: r.coverLetterDocumentId ?? undefined,
    claimsSnapshot: (r.claimsSnapshot as ApplicationRecord["claimsSnapshot"]) ?? [],
    timeline: (r.timeline as ApplicationRecord["timeline"]) ?? [],
    appliedAt: iso(r.appliedAt) ?? null,
    lastActivityAt: r.updatedAt.toISOString(),
    notes: r.notes ?? undefined,
    createdAt: r.createdAt.toISOString(),
  };
}

async function prefsRow(userId: string) {
  const [row] = await getDb().select().from(schema.preferences).where(eq(schema.preferences.userId, userId)).limit(1);
  return row;
}
async function savePrefs(userId: string, data: Preferences, stretchPolicy: StretchPolicy) {
  await getDb()
    .insert(schema.preferences)
    .values({ userId, data, stretchPolicy })
    .onConflictDoUpdate({
      target: schema.preferences.userId,
      set: { data, stretchPolicy, updatedAt: new Date() },
    });
}

export const drizzleStore: DataStore = {
  // ── profile ──
  async getProfile() {
    const userId = await uid();
    const [row] = await getDb()
      .select()
      .from(schema.masterProfiles)
      .where(eq(schema.masterProfiles.userId, userId))
      .orderBy(desc(schema.masterProfiles.updatedAt))
      .limit(1);
    if (row) return row.data as MasterProfile;
    const user = await getCurrentUser();
    return MasterProfileSchema.parse({ contact: { fullName: user?.fullName ?? "You", email: user?.email } });
  },
  async setProfile(p) {
    const userId = await uid();
    const [existing] = await getDb()
      .select({ id: schema.masterProfiles.id })
      .from(schema.masterProfiles)
      .where(eq(schema.masterProfiles.userId, userId))
      .limit(1);
    if (existing) {
      await getDb()
        .update(schema.masterProfiles)
        .set({ data: p, updatedAt: new Date() })
        .where(eq(schema.masterProfiles.id, existing.id));
    } else {
      await getDb().insert(schema.masterProfiles).values({ userId, data: p });
    }
    return p;
  },

  // ── preferences ──
  async getPreferences() {
    const userId = await uid();
    const row = await prefsRow(userId);
    return (row?.data as Preferences) ?? DEFAULT_PREFERENCES;
  },
  async setPreferences(p) {
    const userId = await uid();
    const row = await prefsRow(userId);
    await savePrefs(userId, p, (row?.stretchPolicy as StretchPolicy) ?? DEFAULT_STRETCH_POLICY);
    return p;
  },
  async getStretchPolicy() {
    const userId = await uid();
    const row = await prefsRow(userId);
    return (row?.stretchPolicy as StretchPolicy) ?? DEFAULT_STRETCH_POLICY;
  },
  async setStretchPolicy(p) {
    const userId = await uid();
    const row = await prefsRow(userId);
    await savePrefs(userId, (row?.data as Preferences) ?? DEFAULT_PREFERENCES, p);
    return p;
  },

  // ── companies ──
  async listCompanies() {
    const userId = await uid();
    const rows = await getDb().select().from(schema.companies).where(eq(schema.companies.userId, userId));
    return rows.map((r): CompanyRecord => ({ id: r.id, name: r.name, website: r.website ?? undefined, notes: r.notes ?? undefined }));
  },
  async getCompany(id) {
    const userId = await uid();
    const [r] = await getDb()
      .select()
      .from(schema.companies)
      .where(and(eq(schema.companies.id, id), eq(schema.companies.userId, userId)))
      .limit(1);
    return r ? { id: r.id, name: r.name, website: r.website ?? undefined, notes: r.notes ?? undefined } : undefined;
  },
  async upsertCompanyByName(name) {
    const userId = await uid();
    const [existing] = await getDb()
      .select()
      .from(schema.companies)
      .where(and(eq(schema.companies.userId, userId), sql`lower(${schema.companies.name}) = lower(${name})`))
      .limit(1);
    if (existing) return { id: existing.id, name: existing.name, website: existing.website ?? undefined };
    const [created] = await getDb().insert(schema.companies).values({ userId, name }).returning();
    return { id: created!.id, name: created!.name };
  },

  // ── jobs ──
  async listJobs() {
    const userId = await uid();
    const rows = await getDb()
      .select()
      .from(schema.jobs)
      .where(eq(schema.jobs.userId, userId))
      .orderBy(desc(schema.jobs.createdAt));
    return rows.map(toJob);
  },
  async getJob(id) {
    const userId = await uid();
    const [r] = await getDb()
      .select()
      .from(schema.jobs)
      .where(and(eq(schema.jobs.id, id), eq(schema.jobs.userId, userId)))
      .limit(1);
    return r ? toJob(r) : undefined;
  },
  async createJob(input) {
    const userId = await uid();
    const [r] = await getDb()
      .insert(schema.jobs)
      .values({
        userId,
        companyId: input.companyId || null,
        source: input.source,
        sourceUrl: input.sourceUrl,
        title: input.title,
        companyName: input.company,
        location: input.location,
        descriptionRaw: input.descriptionRaw,
        parsedRequirements: input.parsedRequirements,
        fitScore: input.fitScore,
      })
      .returning();
    return toJob(r!);
  },
  async updateJob(id, patch) {
    const userId = await uid();
    const [r] = await getDb()
      .update(schema.jobs)
      .set({
        ...(patch.company !== undefined ? { companyName: patch.company } : {}),
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.location !== undefined ? { location: patch.location } : {}),
        ...(patch.parsedRequirements !== undefined ? { parsedRequirements: patch.parsedRequirements } : {}),
        ...(patch.fitScore !== undefined ? { fitScore: patch.fitScore } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(schema.jobs.id, id), eq(schema.jobs.userId, userId)))
      .returning();
    return r ? toJob(r) : undefined;
  },

  // ── documents ──
  async listDocuments(jobId) {
    const userId = await uid();
    const where = jobId
      ? and(eq(schema.documents.userId, userId), eq(schema.documents.jobId, jobId))
      : eq(schema.documents.userId, userId);
    const rows = await getDb().select().from(schema.documents).where(where).orderBy(desc(schema.documents.createdAt));
    return rows.map(toDoc);
  },
  async getDocument(id) {
    const userId = await uid();
    const [r] = await getDb()
      .select()
      .from(schema.documents)
      .where(and(eq(schema.documents.id, id), eq(schema.documents.userId, userId)))
      .limit(1);
    return r ? toDoc(r) : undefined;
  },
  async createDocument(input) {
    const userId = await uid();
    const [r] = await getDb()
      .insert(schema.documents)
      .values({
        userId,
        jobId: input.jobId,
        kind: input.kind,
        content: { resume: input.resume, coverLetterBody: input.coverLetterBody, templateId: input.templateId },
        atsScore: input.atsScore,
        version: input.version,
      })
      .returning();
    return toDoc(r!);
  },
  async setDocumentTemplate(documentId, templateId) {
    const userId = await uid();
    await getDb()
      .update(schema.documents)
      .set({ content: sql`jsonb_set(${schema.documents.content}, '{templateId}', ${JSON.stringify(templateId)}::jsonb)`, updatedAt: new Date() })
      .where(and(eq(schema.documents.id, documentId), eq(schema.documents.userId, userId)));
  },

  // ── applications ──
  async listApplications() {
    const userId = await uid();
    const rows = await getDb()
      .select()
      .from(schema.applications)
      .where(eq(schema.applications.userId, userId))
      .orderBy(desc(schema.applications.updatedAt));
    return rows.map(toApp);
  },
  async getApplication(id) {
    const userId = await uid();
    const [r] = await getDb()
      .select()
      .from(schema.applications)
      .where(and(eq(schema.applications.id, id), eq(schema.applications.userId, userId)))
      .limit(1);
    return r ? toApp(r) : undefined;
  },
  async listApplicationsByCompany(companyId) {
    const userId = await uid();
    const rows = await getDb()
      .select()
      .from(schema.applications)
      .where(and(eq(schema.applications.userId, userId), eq(schema.applications.companyId, companyId)));
    return rows.map(toApp);
  },
  async createApplication(input) {
    const userId = await uid();
    const [r] = await getDb()
      .insert(schema.applications)
      .values({
        userId,
        jobId: input.jobId,
        companyId: input.companyId ?? null,
        status: input.status,
        channel: input.channel,
        outcome: input.outcome,
        cvDocumentId: input.cvDocumentId ?? null,
        coverLetterDocumentId: input.coverLetterDocumentId ?? null,
        claimsSnapshot: input.claimsSnapshot,
        timeline: input.timeline,
        appliedAt: input.appliedAt ? new Date(input.appliedAt) : null,
        notes: input.notes,
      })
      .returning();
    return toApp(r!);
  },
  async updateApplication(id, patch) {
    const userId = await uid();
    const [r] = await getDb()
      .update(schema.applications)
      .set({
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.cvDocumentId !== undefined ? { cvDocumentId: patch.cvDocumentId } : {}),
        ...(patch.coverLetterDocumentId !== undefined ? { coverLetterDocumentId: patch.coverLetterDocumentId } : {}),
        ...(patch.claimsSnapshot !== undefined ? { claimsSnapshot: patch.claimsSnapshot } : {}),
        ...(patch.outcome !== undefined ? { outcome: patch.outcome } : {}),
        ...(patch.timeline !== undefined ? { timeline: patch.timeline } : {}),
        ...(patch.appliedAt !== undefined ? { appliedAt: patch.appliedAt ? new Date(patch.appliedAt) : null } : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(schema.applications.id, id), eq(schema.applications.userId, userId)))
      .returning();
    return r ? toApp(r) : undefined;
  },
  async setApplicationStatus(id, status) {
    const userId = await uid();
    const current = await this.getApplication(id);
    if (!current) return undefined;
    const timeline = [...current.timeline, { at: new Date().toISOString(), type: "status_changed", message: `Moved to ${status}` }];
    const appliedAt = status === "applied" && !current.appliedAt ? new Date() : current.appliedAt ? new Date(current.appliedAt) : null;
    const [r] = await getDb()
      .update(schema.applications)
      .set({ status, timeline, appliedAt, updatedAt: new Date() })
      .where(and(eq(schema.applications.id, id), eq(schema.applications.userId, userId)))
      .returning();
    return r ? toApp(r) : undefined;
  },

  // ── claims ledger ──
  async addClaims(companyId, applicationId, claims) {
    if (!claims.length) return;
    const userId = await uid();
    await getDb()
      .insert(schema.claimsLedger)
      .values(claims.map((claim) => ({ userId, companyId: companyId || null, applicationId, claim })));
  },
  async listClaimsByCompany(companyId) {
    const userId = await uid();
    const rows = await getDb()
      .select()
      .from(schema.claimsLedger)
      .where(and(eq(schema.claimsLedger.userId, userId), eq(schema.claimsLedger.companyId, companyId)));
    return rows.map((r): ClaimLedgerRecord => ({
      id: r.id,
      companyId: r.companyId ?? "",
      applicationId: r.applicationId ?? "",
      claim: r.claim as ClaimLedgerRecord["claim"],
      createdAt: r.createdAt.toISOString(),
    }));
  },
  async listLedger() {
    const userId = await uid();
    const rows = await getDb().select().from(schema.claimsLedger).where(eq(schema.claimsLedger.userId, userId));
    return rows.map((r): ClaimLedgerRecord => ({
      id: r.id,
      companyId: r.companyId ?? "",
      applicationId: r.applicationId ?? "",
      claim: r.claim as ClaimLedgerRecord["claim"],
      createdAt: r.createdAt.toISOString(),
    }));
  },

  // ── contacts ──
  async listContacts() {
    const userId = await uid();
    const rows = await getDb().select().from(schema.contacts).where(eq(schema.contacts.userId, userId));
    return rows.map(toContact);
  },
  async listContactsByCompany(companyId) {
    const userId = await uid();
    const rows = await getDb()
      .select()
      .from(schema.contacts)
      .where(and(eq(schema.contacts.userId, userId), eq(schema.contacts.companyId, companyId)));
    return rows.map(toContact);
  },

  // ── interviews (join app→job for company/title) ──
  async listInterviews() {
    const userId = await uid();
    const rows = await getDb()
      .select({
        iv: schema.interviews,
        company: schema.jobs.companyName,
        title: schema.jobs.title,
      })
      .from(schema.interviews)
      .leftJoin(schema.applications, eq(schema.interviews.applicationId, schema.applications.id))
      .leftJoin(schema.jobs, eq(schema.applications.jobId, schema.jobs.id))
      .where(eq(schema.interviews.userId, userId))
      .orderBy(schema.interviews.scheduledAt);
    return rows.map(({ iv, company, title }): InterviewRecord => ({
      id: iv.id,
      applicationId: iv.applicationId ?? "",
      company: company ?? "",
      title: title ?? "Interview",
      scheduledAt: iv.scheduledAt.toISOString(),
      reminders: (iv.reminders as number[]) ?? [],
      prepNotes: iv.prepNotes ?? undefined,
    }));
  },

  // ── preference suggestions ──
  async listSuggestions() {
    const userId = await uid();
    const rows = await getDb()
      .select()
      .from(schema.preferenceSuggestions)
      .where(and(eq(schema.preferenceSuggestions.userId, userId), eq(schema.preferenceSuggestions.status, "pending")));
    return rows.map((r) => r.data as PreferenceSuggestion);
  },
  async resolveSuggestion(label, accepted) {
    const userId = await uid();
    await getDb()
      .update(schema.preferenceSuggestions)
      .set({ status: accepted ? "accepted" : "rejected", updatedAt: new Date() })
      .where(and(eq(schema.preferenceSuggestions.userId, userId), sql`${schema.preferenceSuggestions.data}->>'label' = ${label}`));
  },

  // ── events ──
  async addEvent(e) {
    const userId = await uid();
    await getDb()
      .insert(schema.events)
      .values({ userId, applicationId: e.applicationId ?? null, type: e.type, features: e.features });
  },
  async listEvents() {
    const userId = await uid();
    const rows = await getDb().select().from(schema.events).where(eq(schema.events.userId, userId));
    return rows.map((r): AppEvent => ({
      id: r.id,
      applicationId: r.applicationId ?? undefined,
      type: r.type,
      features: (r.features as Record<string, unknown>) ?? {},
      occurredAt: r.occurredAt.toISOString(),
    }));
  },

  // ── per-user Claude credential (encrypted in connected_accounts) ──
  async getClaudeCredential() {
    const userId = await uid();
    const [r] = await getDb()
      .select()
      .from(schema.connectedAccounts)
      .where(and(eq(schema.connectedAccounts.userId, userId), eq(schema.connectedAccounts.kind, "claude")))
      .limit(1);
    if (!r?.encryptedSession) return null;
    try {
      return { provider: (r.label as AiCredProvider) ?? "api", secret: decryptSecret(r.encryptedSession) };
    } catch {
      return null;
    }
  },
  async setClaudeCredential(cred) {
    const userId = await uid();
    const enc = encryptSecret(cred.secret);
    const [existing] = await getDb()
      .select({ id: schema.connectedAccounts.id })
      .from(schema.connectedAccounts)
      .where(and(eq(schema.connectedAccounts.userId, userId), eq(schema.connectedAccounts.kind, "claude")))
      .limit(1);
    if (existing) {
      await getDb()
        .update(schema.connectedAccounts)
        .set({ label: cred.provider, encryptedSession: enc, status: "active", lastUsedAt: new Date(), updatedAt: new Date() })
        .where(eq(schema.connectedAccounts.id, existing.id));
    } else {
      await getDb()
        .insert(schema.connectedAccounts)
        .values({ userId, kind: "claude", label: cred.provider, encryptedSession: enc, status: "active" });
    }
  },
  async clearClaudeCredential() {
    const userId = await uid();
    await getDb()
      .delete(schema.connectedAccounts)
      .where(and(eq(schema.connectedAccounts.userId, userId), eq(schema.connectedAccounts.kind, "claude")));
  },

  // ── connected external accounts (LinkedIn, etc.) ──
  async listConnectedAccounts() {
    const userId = await uid();
    const rows = await getDb()
      .select()
      .from(schema.connectedAccounts)
      .where(and(eq(schema.connectedAccounts.userId, userId), ne(schema.connectedAccounts.kind, "claude")));
    return rows.map((r) => ({ kind: r.kind, label: r.label ?? undefined, status: r.status, lastUsedAt: iso(r.lastUsedAt) }));
  },
  async connectAccount(kind, label, secret) {
    const userId = await uid();
    const enc = encryptSecret(secret);
    const [existing] = await getDb()
      .select({ id: schema.connectedAccounts.id })
      .from(schema.connectedAccounts)
      .where(and(eq(schema.connectedAccounts.userId, userId), eq(schema.connectedAccounts.kind, kind)))
      .limit(1);
    if (existing) {
      await getDb()
        .update(schema.connectedAccounts)
        .set({ label, encryptedSession: enc, status: "active", lastUsedAt: new Date(), updatedAt: new Date() })
        .where(eq(schema.connectedAccounts.id, existing.id));
    } else {
      await getDb()
        .insert(schema.connectedAccounts)
        .values({ userId, kind, label, encryptedSession: enc, status: "active" });
    }
  },
  async getAccountSecret(kind) {
    const userId = await uid();
    const [r] = await getDb()
      .select()
      .from(schema.connectedAccounts)
      .where(and(eq(schema.connectedAccounts.userId, userId), eq(schema.connectedAccounts.kind, kind)))
      .limit(1);
    if (!r?.encryptedSession) return null;
    try {
      return decryptSecret(r.encryptedSession);
    } catch {
      return null;
    }
  },
  async disconnectAccount(kind) {
    const userId = await uid();
    await getDb()
      .delete(schema.connectedAccounts)
      .where(and(eq(schema.connectedAccounts.userId, userId), eq(schema.connectedAccounts.kind, kind)));
  },
  async enqueueAutomationTask(type, payload = {}) {
    const userId = await uid();
    const [r] = await getDb()
      .insert(schema.automationTasks)
      .values({ userId, type, payload, status: "pending" })
      .returning({ id: schema.automationTasks.id });
    return { id: r!.id };
  },
};

function toContact(r: typeof schema.contacts.$inferSelect): ContactRecord {
  return {
    id: r.id,
    companyId: r.companyId ?? "",
    name: r.name,
    role: r.role ?? "",
    profileUrl: r.profileUrl ?? undefined,
    status: r.status as ContactRecord["status"],
    lastTouchedAt: r.updatedAt.toISOString(),
  };
}
