import { workerConfig } from "../config.js";
import { isLoggedIn, withLinkedInPage } from "../browser/linkedin-session.js";
import { reportLinkedInStatus } from "../status.js";
import { runEasyApply, type ApplyAnswers, type ApplyContext, type ApplyOutcome } from "./easy-apply.js";
import { runExternalApply } from "./external.js";

type ApplyStatus = "applied" | "needs_review" | "failed";

interface ApplyTask {
  task: { id: string; userId: string } | null;
  jobId?: string;
  applicationId?: string;
  sourceUrl?: string;
  company?: string;
  title?: string;
  cvBase64?: string;
  cvFilename?: string;
  coverLetterText?: string;
  answers?: ApplyAnswers;
}

/**
 * Claims prepared `apply_linkedin` tasks (docs already tailored web-side) and
 * submits the application via the user's persistent LinkedIn profile at human
 * speed. Easy Apply → full multi-step wizard (auto-submit gated by
 * AUTOMATION_AUTO_SUBMIT). No Easy Apply → external ATS pre-fill (always stops
 * at needs_review). Dry-run simulates success.
 */
export class ApplyRunner {
  private stopped = false;
  private log(m: string) {
    console.log(`[apply ${new Date().toISOString()}] ${m}`);
  }
  private headers(json = false) {
    return { authorization: `Bearer ${workerConfig.workerSharedSecret}`, ...(json ? { "content-type": "application/json" } : {}) };
  }

  private async next(): Promise<ApplyTask> {
    const res = await fetch(`${workerConfig.webApiUrl}/api/worker/apply/next`, { method: "POST", headers: this.headers() });
    if (!res.ok) throw new Error(`apply/next → ${res.status}`);
    return (await res.json()) as ApplyTask;
  }

  private async report(taskId: string, userId: string, applicationId: string | undefined, status: ApplyStatus, detail?: string) {
    await fetch(`${workerConfig.webApiUrl}/api/worker/apply/report`, {
      method: "POST",
      headers: this.headers(true),
      body: JSON.stringify({ taskId, userId, applicationId, status, detail }),
    });
  }

  /** Ask the web app to answer one form question from the user's profile. */
  private aiAnswer(userId: string, company: string | undefined, title: string | undefined) {
    return async (q: { question: string; type: string; options?: string[] }) => {
      try {
        const res = await fetch(`${workerConfig.webApiUrl}/api/worker/apply/answer`, {
          method: "POST",
          headers: this.headers(true),
          body: JSON.stringify({ userId, company, title, ...q }),
        });
        if (!res.ok) return null;
        const b = (await res.json()) as { answer?: string; confidence?: number; limited?: boolean };
        if (b.limited || typeof b.answer !== "string") return null;
        return { answer: b.answer, confidence: b.confidence ?? 0 };
      } catch {
        return null;
      }
    };
  }

  async runOnce(): Promise<"idle" | "processed"> {
    let t: ApplyTask;
    try {
      t = await this.next();
    } catch (e) {
      this.log(`next error: ${e instanceof Error ? e.message : e}`);
      return "idle";
    }
    if (!t.task) return "idle";
    const { task } = t;
    this.log(`apply task ${task.id} → ${t.title ?? "role"} @ ${t.company ?? "company"}`);

    let status: ApplyStatus = "needs_review";
    let detail = "";
    if (workerConfig.dryRun) {
      const kb = t.cvBase64 ? Math.round((t.cvBase64.length * 0.75) / 1024) : 0;
      this.log(`  [dry-run] would apply with ${t.cvFilename ?? "cv.pdf"} (${kb}KB)`);
      status = "applied";
      detail = "dry-run";
    } else {
      try {
        const r = await this.submit(t);
        status = r.status;
        detail = r.detail;
      } catch (e) {
        status = "failed";
        detail = e instanceof Error ? e.message : String(e);
      }
    }

    await this.report(task.id, task.userId, t.applicationId, status, detail);
    this.log(`  reported ${status}${detail ? ` (${detail})` : ""}`);
    await this.jitter(); // human-speed gap between applies
    return "processed";
  }

  private async submit(t: ApplyTask): Promise<ApplyOutcome> {
    if (!t.sourceUrl) return { status: "needs_review", detail: "no job URL" };
    return withLinkedInPage(async (page, context) => {
      if (!(await isLoggedIn(page))) {
        await reportLinkedInStatus(false).catch(() => {});
        return { status: "needs_review", detail: "LinkedIn not logged in — run login:linkedin" };
      }

      // Apply via the SEARCH right-pane (stable `.jobs-apply-button` + `[role=dialog]`
      // modal). The `/jobs/view/<id>` page uses an obfuscated hashed-class variant
      // (native <dialog> on a /apply/ URL) that our selectors don't target.
      const jobId = t.sourceUrl!.match(/\/jobs\/view\/(\d+)/)?.[1];
      const navUrl = jobId
        ? `https://www.linkedin.com/jobs/search/?currentJobId=${jobId}${t.title ? `&keywords=${encodeURIComponent(t.title)}` : ""}`
        : t.sourceUrl!;
      await page.goto(navUrl, { waitUntil: "domcontentloaded", timeout: 30_000 });
      if (/\/(checkpoint|login|authwall)/.test(page.url())) return { status: "needs_review", detail: "login/checkpoint" };
      await page.waitForSelector("[data-job-id], .jobs-apply-button, .job-details-jobs-unified-top-card__content", { timeout: 12_000 }).catch(() => {});

      const ctx: ApplyContext = {
        userId: t.task!.userId,
        company: t.company,
        title: t.title,
        answers: t.answers ?? blankAnswers(),
        coverLetterText: t.coverLetterText,
        cvBase64: t.cvBase64,
        cvFilename: t.cvFilename,
        aiAnswer: this.aiAnswer(t.task!.userId, t.company, t.title),
      };

      // Dismiss the cookie banner (it can swallow clicks).
      await page.locator("button[action-type='ACCEPT'], button:has-text('Accept')").first().click({ timeout: 2000 }).catch(() => {});

      // Prefer Easy Apply; fall back to the external ATS flow. Target the real
      // apply button (`.jobs-apply-button` / "Easy Apply to <job>") — NOT the
      // "Easy Apply filter" pill that a generic text match would catch.
      const easyApply = page
        .locator("button.jobs-apply-button, button[aria-label*='Easy Apply to' i]")
        .filter({ visible: true })
        .first();
      if ((await easyApply.count()) > 0) {
        await easyApply.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
        await easyApply.click({ timeout: 6000 }).catch(() => {});
        await page.waitForTimeout(2000);
        return runEasyApply(page, ctx);
      }
      this.log("  no Easy Apply — trying external ATS");
      return runExternalApply(page, context, ctx);
    });
  }

  private jitter(): Promise<void> {
    const { minSeconds, maxSeconds } = workerConfig.jitter;
    return new Promise((r) => setTimeout(r, (minSeconds + Math.random() * (maxSeconds - minSeconds)) * 1000));
  }

  async start(): Promise<void> {
    if (!workerConfig.workerSharedSecret) {
      this.log("WORKER_SHARED_SECRET not set — apply disabled.");
      return;
    }
    this.log(`apply up · web=${workerConfig.webApiUrl} · dryRun=${workerConfig.dryRun} · autoSubmit=${workerConfig.autoSubmit}`);
    while (!this.stopped) {
      try {
        let outcome = await this.runOnce();
        while (outcome === "processed") outcome = await this.runOnce();
      } catch (e) {
        this.log(`loop error: ${e instanceof Error ? e.message : e}`);
      }
      await new Promise((r) => setTimeout(r, workerConfig.discoveryPollMs));
    }
  }

  stop() {
    this.stopped = true;
  }
}

function blankAnswers(): ApplyAnswers {
  return { fullName: "", firstName: "", lastName: "", email: "", phone: "", location: "", linkedin: "", website: "", yearsExperience: 0 };
}
