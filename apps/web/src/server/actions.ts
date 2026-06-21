"use server";

import { revalidatePath } from "next/cache";
import {
  CreateJobInputSchema,
  MasterProfileSchema,
  StretchPolicySchema,
  type ApplicationStatus,
  type MasterProfile,
  type StretchPolicy,
} from "@job-hunter/shared";
import { store } from "@/server/store";
import { isTemplate } from "@/server/pdf/templates";
import { resolveUserAi } from "@/lib/ai/resolve";
import { completeText } from "@/lib/ai/provider";
import { createJobFromInput } from "@/server/modules/jobs";
import { generateDocumentsForJob } from "@/server/modules/documents";
import { importProfileFromCv } from "@/server/modules/profile-import";

/** Add a job (parse + fit-score). Returns the new job id for client redirect. */
export async function addJobAction(input: { sourceUrl?: string; descriptionRaw?: string; company?: string; title?: string }) {
  const parsed = CreateJobInputSchema.parse(input);
  const { job, fit } = await createJobFromInput(parsed);
  revalidatePath("/jobs");
  revalidatePath("/dashboard");
  return { jobId: job.id, fitScore: fit.fitScore };
}

/** Save edits to the master profile (career graph). */
export async function updateProfileAction(profile: MasterProfile) {
  const parsed = MasterProfileSchema.parse(profile);
  await store.setProfile(parsed);
  revalidatePath("/profile");
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { ok: true };
}

/** Save the current user's own Claude credential (encrypted at rest). */
export async function saveClaudeCredentialAction(provider: "api" | "subscription", secret: string) {
  const trimmed = secret.trim();
  if (trimmed.length < 10) throw new Error("That key/token looks too short.");
  await store.setClaudeCredential({ provider, secret: trimmed });
  revalidatePath("/settings");
  return { ok: true };
}

/** Run one tiny generation to verify the user's Claude credential actually works. */
export async function testClaudeConnectionAction(): Promise<{ ok: boolean; message: string }> {
  const ai = await resolveUserAi();
  if (ai.mode === "mock") {
    return { ok: false, message: "No credential to test — save your key/token first." };
  }
  try {
    const text = await completeText(
      { system: "You are a connection test. Reply with exactly: OK", prompt: "ping", tier: "fast", maxTokens: 16 },
      ai,
    );
    const replied = text.trim().slice(0, 60) || "(empty reply)";
    return {
      ok: true,
      message: `Connected via ${ai.mode === "subscription" ? "your Max subscription" : "your API key"}. Model replied: "${replied}".`,
    };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
}

/** Remove the current user's Claude credential. */
export async function clearClaudeCredentialAction() {
  await store.clearClaudeCredential();
  revalidatePath("/settings");
  return { ok: true };
}

/** Generate tailored docs (Claude-paced) and queue a LinkedIn Easy Apply for the worker (human-paced). */
export async function autoApplyAction(jobId: string) {
  const linkedin = await store.getAccountSecret("linkedin");
  if (!linkedin) throw new Error("Connect LinkedIn first (Settings → LinkedIn).");
  const result = await generateDocumentsForJob(jobId);
  await store.enqueueAutomationTask("apply_linkedin", {
    jobId,
    applicationId: result.application?.id,
    cvDocumentId: result.cv.id,
    coverDocumentId: result.coverLetter.id,
  });
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/applications");
  return {
    ok: true,
    atsScore: result.atsAfter,
    atsBefore: result.atsBefore,
    atsAfter: result.atsAfter,
    atsDelta: result.atsDelta,
  };
}

/** Queue a LinkedIn job-discovery run for the worker to pick up. */
export async function discoverJobsAction() {
  const linkedin = await store.getAccountSecret("linkedin");
  if (!linkedin) throw new Error("Connect LinkedIn first (Settings → LinkedIn).");
  const { id } = await store.enqueueAutomationTask("find_jobs", {});
  revalidatePath("/jobs");
  return { ok: true, taskId: id };
}

/**
 * Disconnect LinkedIn — clears the persistent-profile connection marker. The
 * actual browser profile lives on the user's worker machine; wipe it there with
 * `pnpm --filter @job-hunter/worker logout:linkedin`.
 */
export async function disconnectLinkedInAction() {
  await store.disconnectAccount("linkedin");
  revalidatePath("/settings");
  return { ok: true };
}

/** Import a master profile from an uploaded CV file. */
export async function importProfileFromCvAction(formData: FormData) {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) throw new Error("Please choose a CV file.");
  if (file.size > 8_000_000) throw new Error("File too large (max 8MB).");
  const buf = new Uint8Array(await file.arrayBuffer());
  const profile = await importProfileFromCv(buf, file.name);
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return {
    fullName: profile.contact.fullName,
    skills: profile.skills.length,
    experiences: profile.experiences.length,
  };
}

/** Generate tailored CV + cover letter for a job. */
export async function generateDocumentsAction(jobId: string) {
  const result = await generateDocumentsForJob(jobId);
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/applications");
  revalidatePath("/documents");
  return {
    applicationId: result.application?.id,
    atsScore: result.atsScore,
    tailoringNotes: result.tailoringNotes,
    claims: result.application?.claimsSnapshot ?? [],
  };
}

/** Switch a CV's template (drives the PDF + LaTeX render). */
export async function setCvTemplateAction(documentId: string, templateId: string) {
  if (!isTemplate(templateId)) throw new Error("Unknown template.");
  await store.setDocumentTemplate(documentId, templateId);
  revalidatePath("/documents");
  return { ok: true };
}

/** Move an application across the Kanban / pipeline. */
export async function moveApplicationAction(id: string, status: ApplicationStatus) {
  const app = await store.setApplicationStatus(id, status);
  // Feed the learning loop.
  if (app) {
    await store.addEvent({
      applicationId: id,
      type: "status_changed",
      features: { status, channel: app.channel, outcome: app.outcome },
    });
  }
  revalidatePath("/applications");
  revalidatePath("/dashboard");
  return { ok: Boolean(app) };
}

/** Update the per-user stretch policy (governs aggressive auto-match bounds). */
export async function updateStretchPolicyAction(patch: Partial<StretchPolicy>) {
  const next = StretchPolicySchema.parse({ ...(await store.getStretchPolicy()), ...patch });
  await store.setStretchPolicy(next);
  revalidatePath("/preferences");
  return next;
}

/** Update the locations the discovery search targets (e.g. Finland, European Union). */
export async function updatePreferenceLocationsAction(locations: string[]) {
  const prefs = await store.getPreferences();
  await store.setPreferences({ ...prefs, locations: locations.map((l) => l.trim()).filter(Boolean) });
  revalidatePath("/preferences");
  return { ok: true };
}

/** Toggle a preference track on/off. */
export async function toggleTrackAction(trackId: string, enabled: boolean) {
  const prefs = await store.getPreferences();
  const tracks = prefs.tracks.map((t) => (t.id === trackId ? { ...t, enabled } : t));
  await store.setPreferences({ ...prefs, tracks });
  revalidatePath("/preferences");
  return { ok: true };
}

/** Toggle a seniority level in preferences. */
export async function toggleSeniorityAction(level: StretchPolicy extends never ? never : string, enabled: boolean) {
  const prefs = await store.getPreferences();
  const set = new Set(prefs.seniority);
  if (enabled) set.add(level as never);
  else set.delete(level as never);
  await store.setPreferences({ ...prefs, seniority: [...set] as never });
  revalidatePath("/preferences");
  return { ok: true };
}

/** Accept or reject an adaptive preference suggestion. */
export async function resolveSuggestionAction(label: string, accepted: boolean) {
  await store.resolveSuggestion(label, accepted);
  revalidatePath("/preferences");
  revalidatePath("/insights");
  return { ok: true };
}
