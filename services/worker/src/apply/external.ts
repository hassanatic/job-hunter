import { writeFile, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { BrowserContext, Page } from "playwright";
import { jitter } from "../browser/humanize.js";
import type { ApplyContext, ApplyOutcome } from "./easy-apply.js";

/** Map an external apply URL to a known ATS (for tailored handling + reporting). */
export function detectAts(url: string): string {
  const u = url.toLowerCase();
  if (/greenhouse\.io|grnh\.se/.test(u)) return "greenhouse";
  if (/lever\.co/.test(u)) return "lever";
  if (/ashbyhq\.com/.test(u)) return "ashby";
  if (/myworkdayjobs\.com|workday/.test(u)) return "workday";
  if (/smartrecruiters\.com/.test(u)) return "smartrecruiters";
  if (/teamtailor\.com/.test(u)) return "teamtailor";
  if (/bamboohr\.com/.test(u)) return "bamboohr";
  if (/workable\.com/.test(u)) return "workable";
  return "unknown";
}

/**
 * Handle jobs that DON'T offer Easy Apply: LinkedIn sends them to an external ATS
 * (Greenhouse, Lever, Ashby, Workday, …). v1 opens the external page, best-effort
 * pre-fills name/email/phone + uploads the CV, then ALWAYS stops at needs_review —
 * external forms are too varied (and account/CAPTCHA-gated) to auto-submit safely.
 * The user gets a pre-filled tab to finish. Per-ATS auto-submit is a follow-up.
 */
export async function runExternalApply(page: Page, context: BrowserContext, ctx: ApplyContext): Promise<ApplyOutcome> {
  // The LinkedIn "Apply" button usually opens the ATS in a new tab.
  const applyBtn = page.locator("button:has-text('Apply'), a:has-text('Apply')").first();
  if ((await applyBtn.count()) === 0) return { status: "needs_review", detail: "No Easy Apply and no external Apply button found" };

  let target: Page = page;
  try {
    const [popup] = await Promise.all([
      context.waitForEvent("page", { timeout: 8000 }).catch(() => null),
      applyBtn.click().catch(() => {}),
    ]);
    if (popup) {
      target = popup;
      await target.waitForLoadState("domcontentloaded", { timeout: 30_000 }).catch(() => {});
    } else {
      // No popup — it may have navigated this tab.
      await page.waitForLoadState("domcontentloaded", { timeout: 15_000 }).catch(() => {});
    }
  } catch {
    /* fall through with whatever we have */
  }

  const url = target.url();
  const ats = detectAts(url);

  let cvPath: string | undefined;
  let filled = 0;
  try {
    filled += await fillByLabels(target, ctx.answers);

    // Upload the CV into the first file input, if any.
    if (ctx.cvBase64) {
      const fileInput = target.locator("input[type=file]").first();
      if ((await fileInput.count()) > 0) {
        cvPath = join(tmpdir(), ctx.cvFilename ?? "cv.pdf");
        await writeFile(cvPath, Buffer.from(ctx.cvBase64, "base64"));
        await fileInput.setInputFiles(cvPath).catch(() => {});
        filled++;
        await jitter(600, 1400);
      }
    }

    return {
      status: "needs_review",
      detail: `External ATS (${ats}) — pre-filled ${filled} field(s); finish & submit manually: ${url.slice(0, 120)}`,
    };
  } finally {
    if (cvPath) await unlink(cvPath).catch(() => {});
  }
}

/** Best-effort fill of common contact fields by matching name/id/placeholder/label. */
async function fillByLabels(page: Page, a: ApplyContext["answers"]): Promise<number> {
  const targets: { match: RegExp; value: string }[] = [
    { match: /first.?name/i, value: a.firstName },
    { match: /last.?name|surname/i, value: a.lastName },
    { match: /full.?name|^name$/i, value: a.fullName },
    { match: /e.?mail/i, value: a.email },
    { match: /phone|mobile|tel/i, value: a.phone },
    { match: /location|city/i, value: a.location },
    { match: /linkedin/i, value: a.linkedin },
    { match: /website|portfolio|github/i, value: a.website },
  ];
  let count = 0;
  const inputs = await page.locator("input[type=text], input[type=email], input[type=tel], input:not([type]), textarea").all();
  for (const input of inputs) {
    if (!(await input.isVisible().catch(() => false))) continue;
    if ((await input.inputValue().catch(() => ""))?.trim()) continue;
    const hay = [
      await input.getAttribute("name").catch(() => ""),
      await input.getAttribute("id").catch(() => ""),
      await input.getAttribute("placeholder").catch(() => ""),
      await input.getAttribute("aria-label").catch(() => ""),
    ]
      .filter(Boolean)
      .join(" ");
    const hit = targets.find((t) => t.value && t.match.test(hay));
    if (hit) {
      await input.fill(hit.value).catch(() => {});
      count++;
      await jitter(150, 450);
    }
  }
  return count;
}
