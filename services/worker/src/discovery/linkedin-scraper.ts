import { workerConfig } from "../config.js";
import { isLoggedIn, withLinkedInPage } from "../browser/linkedin-session.js";
import type { DiscoveredJob } from "./sample.js";

interface Prefs {
  tracks?: { label: string; enabled: boolean }[];
  locations?: string[];
}

export class NotLoggedInError extends Error {
  constructor() {
    super("LinkedIn profile is not logged in — run `pnpm --filter @job-hunter/worker login:linkedin`.");
    this.name = "NotLoggedInError";
  }
}

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/**
 * Scrape LinkedIn job search using the worker's PERSISTENT logged-in profile
 * (no cookie injection). Selectors target the LOGGED-IN jobs UI (confirmed
 * against the live DOM): cards are `li[data-occludable-job-id]` /
 * `div.job-card-container[data-job-id]`, with title/company/location in
 * `.artdeco-entity-lockup__{title,subtitle,caption}`. The list is virtualized,
 * so we scroll to render cards, then open the top N for the full description.
 *
 * Searches every location in preferences (defaults to Finland + the EU).
 * Throws NotLoggedInError if the profile session is gone.
 */
export async function scrapeLinkedInJobs(preferences: Prefs, log: (m: string) => void): Promise<DiscoveredJob[]> {
  const keywords =
    (preferences?.tracks ?? [])
      .filter((t) => t.enabled)
      .map((t) => t.label)
      .join(" ") || "software engineer";
  const locations = preferences?.locations?.length ? preferences.locations : ["Finland", "European Union"];

  return withLinkedInPage(async (page) => {
    if (!(await isLoggedIn(page))) throw new NotLoggedInError();

    const found = new Map<string, DiscoveredJob>();
    for (const location of locations) {
      const url = `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(keywords)}&location=${encodeURIComponent(location)}`;
      log(`search "${keywords}" in "${location}"`);
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
      if (/\/(login|checkpoint|authwall)/.test(page.url())) {
        log("hit login/checkpoint — session invalid or flagged; stopping");
        throw new NotLoggedInError();
      }
      await page.waitForSelector("[data-job-id], li[data-occludable-job-id]", { timeout: 15_000 }).catch(() => {});

      // The results list is virtualized — scroll to render more cards.
      for (let i = 0; i < 6; i++) {
        await page.evaluate(() => {
          const el = document.querySelector(".scaffold-layout__list") ?? document.scrollingElement;
          el?.scrollBy(0, 1600);
        });
        await page.waitForTimeout(450);
      }

      const cards = await page.locator("li[data-occludable-job-id]").all();
      log(`  ${cards.length} cards`);
      let descCount = 0;
      for (const card of cards) {
        const jobId = (await card.getAttribute("data-occludable-job-id")) ?? "";
        const title = clean(
          await card
            .locator(".artdeco-entity-lockup__title, .job-card-list__title")
            .first()
            .textContent()
            .catch(() => ""),
        );
        const company = clean(
          await card
            .locator(".artdeco-entity-lockup__subtitle")
            .first()
            .textContent()
            .catch(() => ""),
        );
        const loc = clean(
          await card
            .locator(".artdeco-entity-lockup__caption, .job-card-container__metadata-wrapper")
            .first()
            .textContent()
            .catch(() => ""),
        );
        if (!title || !jobId || found.has(jobId)) continue;

        // Click the card (SPA — updates the right pane, no navigation) to read
        // the full description from the stable `#job-details` container. Only the
        // top N per location (the rest keep the snippet — JD is re-fetched at apply).
        let descriptionRaw = `${title} at ${company}. ${loc}`;
        if (descCount < workerConfig.discoveryJdLimit) {
          try {
            await card.scrollIntoViewIfNeeded({ timeout: 3000 });
            await card
              .locator("a")
              .first()
              .click({ timeout: 3500 });
            await page.waitForTimeout(700 + Math.random() * 400);
            const desc = clean(
              await page
                .locator("#job-details")
                .first()
                .textContent()
                .catch(() => ""),
            );
            if (desc.length > 80) {
              descriptionRaw = `${title} at ${company}.\n${desc}`;
              descCount++;
            }
          } catch {
            // keep the snippet on any click/read failure
          }
        }
        found.set(jobId, {
          title,
          company,
          location: loc || location,
          sourceUrl: `https://www.linkedin.com/jobs/view/${jobId}`,
          descriptionRaw,
        });
      }
    }

    log(`scraped ${found.size} jobs`);
    return [...found.values()];
  });
}
