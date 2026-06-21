import "./load-env.js";
import { writeFile } from "node:fs/promises";
import { closeLinkedIn, isLoggedIn, linkedinProfileDir, withLinkedInPage } from "./browser/linkedin-session.js";

/**
 * Standalone LinkedIn scrape diagnostic — verifies selectors against the live
 * site using the worker's PERSISTENT profile (run `login:linkedin` first).
 *
 *   pnpm --filter @job-hunter/worker debug:linkedin
 *
 * Optional: DEBUG_KEYWORDS, DEBUG_LOCATION (default Finland), WORKER_HEADLESS=true.
 * Saves linkedin-debug.html + linkedin-debug.png. Run with the worker stopped.
 */
const keywords = process.env.DEBUG_KEYWORDS || "software engineer";
const location = process.env.DEBUG_LOCATION || "Finland";
const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

console.log(`→ profile: ${linkedinProfileDir()}`);

await withLinkedInPage(async (page) => {
  if (!(await isLoggedIn(page))) {
    console.error("✗ Not logged in. Run: pnpm --filter @job-hunter/worker login:linkedin");
    return;
  }

  const url = `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(keywords)}&location=${encodeURIComponent(location)}`;
  console.log(`→ searching "${keywords}" in "${location}"`);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
  await page.waitForSelector("[data-job-id], li[data-occludable-job-id]", { timeout: 15_000 }).catch(() => {});

  console.log("→ final url:", page.url());
  console.log("→ login/checkpoint wall:", /\/(login|checkpoint|authwall)/.test(page.url()));

  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => {
      const el = document.querySelector(".scaffold-layout__list") ?? document.scrollingElement;
      el?.scrollBy(0, 1600);
    });
    await page.waitForTimeout(700);
  }

  const cards = await page.locator("li[data-occludable-job-id]").all();
  console.log(`→ ${cards.length} cards found. First 6:`);
  let firstId: string | null = null;
  for (const card of cards.slice(0, 6)) {
    const id = await card.getAttribute("data-occludable-job-id");
    firstId = firstId ?? id;
    const title = clean(await card.locator(".artdeco-entity-lockup__title, .job-card-list__title").first().textContent().catch(() => ""));
    const company = clean(await card.locator(".artdeco-entity-lockup__subtitle").first().textContent().catch(() => ""));
    const loc = clean(await card.locator(".artdeco-entity-lockup__caption").first().textContent().catch(() => ""));
    console.log(`   • ${title || "(no title)"} — ${company || "(no company)"} — ${loc || "(no loc)"} [${id}]`);
  }

  await page.screenshot({ path: "linkedin-debug.png" }).catch(() => {});
  await writeFile("linkedin-debug.html", await page.content());
  console.log("✓ saved linkedin-debug.png + linkedin-debug.html (search page)");

  // Validate the description via the right pane's stable #job-details (no nav —
  // the first job is auto-selected; click it only if the pane is empty).
  const firstCard = cards[0];
  if (firstCard) {
    console.log(`\n→ reading the selected job's description from #job-details (job ${firstId}):`);
    await page.waitForSelector("#job-details", { timeout: 8_000 }).catch(() => {});
    let txt = clean(await page.locator("#job-details").first().textContent().catch(() => ""));
    if (txt.length < 80) {
      await firstCard.locator("a").first().click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(1800);
      txt = clean(await page.locator("#job-details").first().textContent().catch(() => ""));
    }
    console.log(`   #job-details → ${txt.length} chars`);
    console.log(`   preview: "${txt.slice(0, 180)}…"`);
  }
});

await closeLinkedIn();
process.exit(0);
