import "./load-env.js";
import { writeFile } from "node:fs/promises";
import { closeLinkedIn, isLoggedIn, withLinkedInPage } from "./browser/linkedin-session.js";
import { runEasyApply } from "./apply/easy-apply.js";

/**
 * SAFE diagnostic for the Easy Apply wizard — opens a real Easy Apply modal and
 * DUMPS its structure (question labels, control types, options, footer buttons)
 * so the selectors in easy-apply.ts can be tuned to the live DOM. It NEVER clicks
 * Submit. Run with the worker stopped.
 *
 *   pnpm --filter @job-hunter/worker debug:easy-apply
 *   (optional: DEBUG_JOB_URL=<a specific linkedin job url>, DEBUG_KEYWORDS, DEBUG_LOCATION)
 */
const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const keywords = process.env.DEBUG_KEYWORDS || "software engineer";
const location = process.env.DEBUG_LOCATION || "Finland";
const jobUrl = process.env.DEBUG_JOB_URL;

await withLinkedInPage(async (page) => {
  if (!(await isLoggedIn(page))) {
    console.error("✗ Not logged in. Run: pnpm --filter @job-hunter/worker login:linkedin");
    return;
  }

  if (jobUrl) {
    console.log(`→ opening ${jobUrl}`);
    await page.goto(jobUrl, { waitUntil: "domcontentloaded", timeout: 45_000 });
  } else {
    // Easy-Apply-only search (f_AL=true), then open the first card.
    const url = `https://www.linkedin.com/jobs/search/?f_AL=true&keywords=${encodeURIComponent(keywords)}&location=${encodeURIComponent(location)}`;
    console.log(`→ searching Easy-Apply jobs: "${keywords}" in "${location}"`);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await page.waitForSelector("li[data-occludable-job-id]", { timeout: 15_000 }).catch(() => {});
    await page.locator("li[data-occludable-job-id] a").first().click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(2500);
  }

  // Dismiss the cookie-consent banner if present (it can swallow clicks).
  await page.locator("button[action-type='ACCEPT'], button:has-text('Accept')").first().click({ timeout: 2500 }).catch(() => {});

  // The REAL apply button (not the "Easy Apply filter" pill): .jobs-apply-button,
  // aria-label "Easy Apply to <job>".
  const easyApply = page
    .locator("button.jobs-apply-button, button[aria-label^='Easy Apply to' i], button[aria-label*='Easy Apply to' i]")
    .filter({ visible: true })
    .first();
  if ((await easyApply.count()) === 0) {
    console.error("✗ No (visible) Easy Apply button on this job (external apply). Try another job / DEBUG_JOB_URL.");
    return;
  }
  console.log("→ easy-apply button:", JSON.stringify({
    tag: await easyApply.evaluate((el) => el.tagName).catch(() => "?"),
    aria: await easyApply.getAttribute("aria-label").catch(() => null),
    cls: (await easyApply.getAttribute("class").catch(() => ""))?.slice(0, 80),
    text: clean(await easyApply.textContent().catch(() => "")),
  }));
  console.log("→ clicking Easy Apply…");
  await easyApply.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
  await easyApply.click({ timeout: 6000 }).catch((e) => console.log("  click error:", e instanceof Error ? e.message : e));

  // Diagnose which modal selector matches — poll for up to 10s.
  const candidates = [
    "[role='dialog']",
    "dialog",
    ".artdeco-modal",
    ".artdeco-modal-overlay",
    "div.jobs-easy-apply-modal",
    "[data-test-modal]",
    "[class*='easy-apply']",
    "[aria-labelledby*='easy-apply' i]",
  ];
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(2000);
    const hits = await Promise.all(candidates.map((c) => page.locator(c).count()));
    if (hits.some((h) => h > 0)) break;
    console.log(`   …waiting for modal (${(i + 1) * 2}s)`);
  }
  console.log("→ modal candidate matches:");
  for (const c of candidates) console.log(`   ${(await page.locator(c).count())} × ${c}`);
  console.log("→ url now:", page.url());
  await page.screenshot({ path: "easy-apply-debug.png" }).catch(() => {});

  let modal = page.locator("[role='dialog']").first();
  for (const c of candidates) {
    if ((await page.locator(c).count()) > 0) { modal = page.locator(c).first(); break; }
  }
  if ((await modal.count()) === 0) {
    console.error("✗ No modal matched any candidate. See easy-apply-debug.png.");
    await writeFile("easy-apply-debug.html", await page.content()).catch(() => {});
    return;
  }
  console.log(`→ using modal: matched a candidate (saved screenshot).`);

  // RUN MODE: drive the real wizard with a no-op AI (zero quota) to validate
  // fill + navigation + the safe stop. AUTOMATION_AUTO_SUBMIT stays off, so it
  // never submits — it fills what it can and stops at review or the first
  // AI-needed question.
  if (process.env.DEBUG_RUN_WIZARD === "true") {
    console.log("\n→ RUN MODE: driving the wizard (no-op AI, no submit)…");
    const answers = {
      fullName: "Hassan Abdullah",
      firstName: "Hassan",
      lastName: "Abdullah",
      email: "",
      phone: "+358 40 1234567",
      location: "Helsinki, Finland",
      linkedin: "",
      website: "",
      yearsExperience: 5,
    };
    const outcome = await runEasyApply(page, {
      userId: "debug",
      company: "Debug Co",
      title: "Debug Role",
      answers,
      aiAnswer: async (q) => {
        console.log(`   [ai-needed] ${q.type}: ${q.question}${q.options ? ` opts=${JSON.stringify(q.options)}` : ""}`);
        return null; // no-op — proves the safe-stop path without spending tokens
      },
    });
    console.log(`\n→ wizard outcome: ${outcome.status} — ${outcome.detail}`);
    await page.keyboard.press("Escape").catch(() => {});
    return;
  }

  // Dump up to 4 steps (advancing with Next/Continue — never Submit).
  for (let step = 1; step <= 4; step++) {
    console.log(`\n===== STEP ${step} =====`);
    const groups = await modal.locator("[data-test-form-element], .fb-dash-form-element, .jobs-easy-apply-form-element").all();
    console.log(`form groups matched: ${groups.length}`);
    for (const g of groups.slice(0, 12)) {
      const label = clean(await g.locator("label").first().textContent().catch(() => ""));
      const types: string[] = [];
      if (await g.locator("select").count()) types.push("select");
      if (await g.locator("input[type=radio]").count()) types.push("radio");
      if (await g.locator("textarea").count()) types.push("textarea");
      if (await g.locator("input[type=text],input[type=email],input[type=tel],input[type=number]").count()) types.push("text");
      if (await g.locator("input[type=file]").count()) types.push("file");
      console.log(`  • [${types.join(",") || "?"}] ${label || "(no label)"}`);
    }
    const buttons = await modal.locator("footer button, button").all();
    const labels: string[] = [];
    for (const b of buttons.slice(0, 8)) {
      const t = clean(await b.textContent().catch(() => "")) || clean(await b.getAttribute("aria-label").catch(() => ""));
      if (t) labels.push(t);
    }
    console.log(`buttons: ${labels.join(" | ")}`);

    if (step === 1) await writeFile("easy-apply-debug.html", await modal.innerHTML().catch(() => "")).catch(() => {});

    const next = modal.locator("button[aria-label*='Continue' i], button[aria-label*='next' i], button:has-text('Next'), button:has-text('Continue')").first();
    const isSubmitOnly = (await modal.locator("button[aria-label*='Submit' i]").count()) > 0 && (await next.count()) === 0;
    if (isSubmitOnly) {
      console.log("\n→ reached the SUBMIT step (not clicking). Dump complete.");
      break;
    }
    if ((await next.count()) === 0) {
      console.log("\n→ no Next/Continue button found — stopping.");
      break;
    }
    await next.click().catch(() => {});
    await page.waitForTimeout(1500);
  }

  console.log("\n✓ saved easy-apply-debug.html (step 1 modal). No application was submitted.");
  // Close the modal (discard draft) without submitting.
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(500);
  await page.locator("button[aria-label*='Dismiss' i], button:has-text('Discard')").first().click({ timeout: 2000 }).catch(() => {});
});

await closeLinkedIn();
process.exit(0);
