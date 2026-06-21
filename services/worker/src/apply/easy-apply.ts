import { writeFile, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Locator, Page } from "playwright";
import { workerConfig } from "../config.js";
import { jitter } from "../browser/humanize.js";

export interface ApplyAnswers {
  fullName: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  website: string;
  yearsExperience: number;
}

export interface ApplyContext {
  userId: string;
  company?: string;
  title?: string;
  answers: ApplyAnswers;
  coverLetterText?: string;
  cvBase64?: string;
  cvFilename?: string;
  /** Async AI answerer for questions we can't fill deterministically. */
  aiAnswer: (q: { question: string; type: string; options?: string[] }) => Promise<{ answer: string; confidence: number } | null>;
}

export type ApplyOutcome = { status: "applied" | "needs_review" | "failed"; detail: string };

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const MIN_CONFIDENCE = 0.6;

/**
 * Drive LinkedIn's multi-step "Easy Apply" modal: upload the CV, fill each step's
 * fields (deterministically where we can, AI-assisted otherwise), advance through
 * Next/Review, and finally Submit — but ONLY when AUTOMATION_AUTO_SUBMIT=true.
 * Otherwise it fills everything and stops at the review step (needs_review) so a
 * human eyeballs the first real submissions. Bails to needs_review on any
 * required question it can't answer confidently — never guesses at an employer.
 */
export async function runEasyApply(page: Page, ctx: ApplyContext): Promise<ApplyOutcome> {
  const modal = page.locator("div.jobs-easy-apply-modal, [role='dialog'], .artdeco-modal").first();
  await modal.waitFor({ state: "visible", timeout: 8000 }).catch(() => {});
  if ((await modal.count()) === 0) return { status: "needs_review", detail: "Easy Apply modal didn't open" };

  let cvPath: string | undefined;
  let uploaded = false;
  try {
    for (let step = 0; step < 12; step++) {
      await jitter(400, 1100);

      // Upload the TAILORED CV once, on the résumé step (even if old résumés are
      // listed — we want this job's tailored version selected).
      if (ctx.cvBase64 && !uploaded) {
        const fileInput = modal.locator("input[type=file]").first();
        if ((await fileInput.count()) > 0) {
          cvPath ??= await writeTmpCv(ctx.cvBase64, ctx.cvFilename);
          await fileInput.setInputFiles(cvPath).catch(() => {});
          uploaded = true;
          await jitter(900, 1800);
        }
      }

      // Fill every fillable question on this step.
      const unresolved = await fillStep(modal, ctx);
      if (unresolved) return { status: "needs_review", detail: `Couldn't answer: "${unresolved}"` };

      // Decide the footer action: Submit > Review > Next.
      const submit = footerButton(modal, ["Submit application"]);
      if ((await submit.count()) > 0) {
        if (!workerConfig.autoSubmit) {
          return { status: "needs_review", detail: "Filled & ready to submit — AUTO_SUBMIT off (review then enable)" };
        }
        await dismissFollowCompany(modal);
        await submit.first().click();
        await jitter(1500, 2500);
        return { status: "applied", detail: "Submitted via Easy Apply" };
      }

      const advance = footerButton(modal, ["Review your application", "Review", "Continue to next step", "Next", "Continue"]);
      if ((await advance.count()) === 0) return { status: "needs_review", detail: "No Next/Review/Submit button found" };

      await advance.first().click();
      await jitter(700, 1500);

      // A validation error means a required field we didn't fill.
      const err = modal.locator(".artdeco-inline-feedback--error, [role='alert']").first();
      if ((await err.count()) > 0) {
        const msg = clean(await err.textContent().catch(() => "")) || "required field";
        return { status: "needs_review", detail: `Required field unanswered (${msg.slice(0, 80)})` };
      }
    }
    return { status: "needs_review", detail: "Too many steps — stopped for review" };
  } finally {
    if (cvPath) await unlink(cvPath).catch(() => {});
  }
}

/** Fill all unfilled controls in the current step. Returns the first question we couldn't answer, or null. */
async function fillStep(modal: Locator, ctx: ApplyContext): Promise<string | null> {
  const groups = await modal.locator("[data-test-form-element], .fb-dash-form-element, .jobs-easy-apply-form-element").all();
  for (const group of groups) {
    const label = clean(await group.locator("label").first().textContent().catch(() => ""));
    if (!label) continue;

    // Textareas (cover letter / free text).
    const textarea = group.locator("textarea").first();
    if ((await textarea.count()) > 0) {
      if (clean(await textarea.inputValue().catch(() => ""))) continue;
      const val = /cover|why|motivat/i.test(label) && ctx.coverLetterText ? ctx.coverLetterText : await resolve(label, "textarea", undefined, ctx);
      if (val) await textarea.fill(val).catch(() => {});
      continue;
    }

    // Native selects.
    const select = group.locator("select").first();
    if ((await select.count()) > 0) {
      const current = clean(await select.inputValue().catch(() => ""));
      const options = (await select.locator("option").allTextContents()).map(clean).filter((o) => o && !/^select|^choose/i.test(o));
      if (current && !/^select|^choose/i.test(current)) continue;
      const val = await resolve(label, "select", options, ctx);
      if (!val) return label;
      await select.selectOption({ label: val }).catch(async () => {
        await select.selectOption(val).catch(() => {});
      });
      continue;
    }

    // Radio groups (fieldset). The option labels are <label>s; the QUESTION is the
    // group text minus those options (LinkedIn doesn't always put it in the first label).
    const radios = group.locator("input[type=radio]");
    if ((await radios.count()) > 0) {
      if ((await group.locator("input[type=radio]:checked").count()) > 0) continue;
      const options = (await group.locator("label").allTextContents()).map(clean).filter(Boolean);
      let question = clean(await group.textContent().catch(() => "")) || label;
      for (const o of options) question = question.split(o).join(" ");
      question = clean(question) || label;
      const val = await resolve(question, "radio", options, ctx);
      if (!val) return question;
      const opt = group.locator("label", { hasText: val }).first();
      if ((await opt.count()) > 0) await opt.click().catch(() => {});
      else return question;
      continue;
    }

    // Text/number/email/tel inputs.
    const input = group.locator("input[type=text], input[type=email], input[type=tel], input[type=number], input:not([type])").first();
    if ((await input.count()) > 0) {
      if (clean(await input.inputValue().catch(() => ""))) continue;
      const val = await resolve(label, "text", undefined, ctx);
      if (!val) return label;
      await input.fill(val).catch(() => {});
    }
  }
  return null;
}

/** Resolve an answer for a labeled field: deterministic first, then AI, then give up. */
async function resolve(
  label: string,
  type: string,
  options: string[] | undefined,
  ctx: ApplyContext,
): Promise<string | null> {
  const known = deterministic(label, ctx.answers);
  if (known) {
    if (options?.length) return options.find((o) => o.toLowerCase().includes(known.toLowerCase())) ?? known;
    return known;
  }
  const ai = await ctx.aiAnswer({ question: label, type, options });
  if (ai && ai.answer && ai.confidence >= MIN_CONFIDENCE) {
    if (options?.length) return options.find((o) => o.toLowerCase() === ai.answer.toLowerCase()) ?? options.find((o) => o.toLowerCase().includes(ai.answer.toLowerCase())) ?? ai.answer;
    return ai.answer;
  }
  return null;
}

function deterministic(label: string, a: ApplyAnswers): string | null {
  const l = label.toLowerCase();
  if (/first name/.test(l)) return a.firstName;
  if (/last name|surname|family name/.test(l)) return a.lastName;
  if (/full name|^name$|your name/.test(l)) return a.fullName;
  if (/email/.test(l)) return a.email;
  if (/phone|mobile/.test(l)) return a.phone || null;
  if (/city|location|where.*based/.test(l)) return a.location || null;
  if (/linkedin/.test(l)) return a.linkedin || null;
  if (/website|portfolio|github/.test(l)) return a.website || null;
  // NOTE: "years of experience" questions are usually SKILL-SPECIFIC
  // (e.g. "...with Vue.js") — answer those via AI from the profile, not the
  // total. Only a clearly generic phrasing falls back to the total here.
  if (/^how many years of (professional |work )?experience do you have\??$/.test(l.trim())) return String(a.yearsExperience || "");
  return null;
}

function footerButton(modal: Locator, labels: string[]): Locator {
  const sel = labels
    .flatMap((t) => [`button[aria-label="${t}"]`, `button[aria-label*="${t}" i]`, `button:has-text("${t}")`])
    .join(", ");
  return modal.locator(sel);
}

async function dismissFollowCompany(modal: Locator) {
  const follow = modal.locator("label:has-text('Follow') input[type=checkbox]:checked, input#follow-company-checkbox:checked").first();
  if ((await follow.count()) > 0) await follow.click().catch(() => {});
}

async function writeTmpCv(cvBase64: string, filename?: string): Promise<string> {
  const p = join(tmpdir(), filename ?? "cv.pdf");
  await writeFile(p, Buffer.from(cvBase64, "base64"));
  return p;
}
