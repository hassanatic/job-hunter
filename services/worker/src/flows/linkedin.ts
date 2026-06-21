import type { Flow } from "./types.js";

/** LinkedIn Easy Apply — gated by limit-aware scheduling (docs already tailored). */
export const linkedinEasyApply: Flow = async (task, ctx) => {
  const { jobId } = task.payload as { jobId?: string };
  ctx.log(`linkedin_easy_apply → job=${jobId}`);
  if (ctx.dryRun) {
    ctx.log("  [dry-run] would open the posting, click Easy Apply, attach CV, answer questions, submit.");
    return { status: "succeeded", detail: "dry-run: simulated Easy Apply" };
  }
  return { status: "needs_review", needsReviewReason: "live Easy Apply not implemented in skeleton" };
};

/** Send a connection request — HUMAN-SPEED gated (protects the account). */
export const linkedinConnect: Flow = async (task, ctx) => {
  const { contactId, note } = task.payload as { contactId?: string; note?: string };
  ctx.log(`linkedin_connect → contact=${contactId}`);
  if (ctx.dryRun) {
    ctx.log(`  [dry-run] would send connection request with note: "${(note ?? "").slice(0, 60)}…"`);
    return { status: "succeeded", detail: "dry-run: simulated connection request" };
  }
  return { status: "needs_review", needsReviewReason: "live connect not implemented in skeleton" };
};

/** Send a message — HUMAN-SPEED gated. */
export const linkedinMessage: Flow = async (task, ctx) => {
  const { contactId, message } = task.payload as { contactId?: string; message?: string };
  ctx.log(`linkedin_message → contact=${contactId}`);
  if (ctx.dryRun) {
    ctx.log(`  [dry-run] would type & send message: "${(message ?? "").slice(0, 60)}…"`);
    return { status: "succeeded", detail: "dry-run: simulated message" };
  }
  return { status: "needs_review", needsReviewReason: "live message not implemented in skeleton" };
};
