# Job Hunter — Handoff / Living Context

> Read this first when resuming in a new session. It captures architecture, conventions, status, and next steps so you don't re-read the whole repo. Keep it updated at the end of each phase.

## ▶ RESUME HERE (most recent — Jun 21, AUTO-APPLY engine)
**Auto job application is BUILT + live-validated (no real submissions made).** The user re-prioritized: enrichment is low-value (tailored CVs score high anyway) → **enrichment is now opt-in** (`ENRICHMENT_ENABLED`, default off); **auto-apply is the main app.**

**What's built (this session):**
- **Easy Apply wizard** (`services/worker/src/apply/easy-apply.ts`): drives the multi-step modal — uploads the tailored CV, fills contact fields deterministically, routes skill/eligibility questions to AI, advances Next→Review→Submit. **Submit is gated by `AUTOMATION_AUTO_SUBMIT` (default OFF)** → it fills everything and stops at `needs_review` ("ready to submit") so the user eyeballs the first ones. Never guesses: low-confidence (<0.6) answers are left → `needs_review`.
- **AI question answerer** (`engine.answerApplicationQuestion` + `POST /api/worker/apply/answer` + `ApplicationAnswerOutputSchema`): answers one form question truthfully from the profile, returns `{answer, confidence, reasoning}`. Worker calls it mid-form. **Validated:** "CI/CD experience?"→Yes (conf 1.0, cited real pipeline work); "years with React?"→0 (conf 0.35 → left for review, honest).
- **External (non-Easy-Apply) apply** (`apply/external.ts`): detects ATS (greenhouse/lever/ashby/workday/…), opens the external page (handles new tab), best-effort pre-fills name/email/phone + uploads CV, then ALWAYS stops at `needs_review` (external forms too varied to auto-submit in v1). Built; needs live tuning per-ATS.
- **Old-vs-new ATS delta** (`generateDocumentsForJob` → `atsBefore/atsAfter/atsDelta` from `scoreAts(baseResume)` vs tailored); `autoApplyAction` returns it.
- `apply/next` now returns `answers` (profile-derived) + `coverLetterText` (no more `li_at`). `apply/index.ts` orchestrates Easy Apply vs external via the persistent profile.
- **CLI reliability fixes (root-caused):** `completeJSON` does 3 tries + raw-output snippet in errors; `jdParsePrompt` no longer passes the URL + says "work only from text, never browse"; the `claude` CLI spawns with `--disallowedTools WebFetch,WebSearch,Bash,Read,Edit,Write` (it was trying to WebFetch login-walled JD URLs and asking for paste).

**Live-validated via `pnpm --filter @job-hunter/worker debug:easy-apply`** (safe dumper + `DEBUG_RUN_WIZARD=true` run mode, never submits): real 3-step Easy Apply (contact → résumé → 11 questions incl. years-with-X and Yes/No) — modal opens, selectors match (`.jobs-apply-button` is the real button; the "Easy Apply filter" pill was the earlier miss), contact fills, skill Qs route to AI, safe-stops at `needs_review`. typecheck + web build green.

**To actually run auto-apply:** worker stopped now. `AUTOMATION_ENABLED=true AUTOMATION_DRY_RUN=false pnpm --filter @job-hunter/worker dev`, click **Auto-apply (LinkedIn)** on a job (generates tailored docs + queues `apply_linkedin`). It fills + stops at review. **Set `AUTOMATION_AUTO_SUBMIT=true` only after eyeballing a few** → then it really submits.
**Next:** per-ATS external flows (greenhouse/lever auto-submit), daily-cap enforcement, recurring discovery (decision #2 launchd agent).

**CV/PDF/LaTeX bug fixes (Jun 21):** (1) **PDF text overlap** — `resume-document.tsx` had `wrap={false}` on each whole *section*; a long section that didn't fit the remaining page rendered overlapping. Fixed: sections flow/wrap, `wrap={false}` moved to individual items, `minPresenceAhead` on section titles, hyphenation disabled (`Font.registerHyphenationCallback`). (2) **LaTeX `\textbullet{}` mangled** to `\textbackslash{}textbullet{}` — the skills line escaped *after* inserting the separator; fixed to escape each skill then join (matching the contact line). **Confirmed by real render** via `apps/web/scripts/render-cv-test.mts <docId>` (writes /tmp/cv-test.{pdf,tex}) — clean 2-page PDF, correct tex. **No local LaTeX engine** (pdflatex/tectonic/etc. all absent) so we can't compile .tex here; react-pdf remains the submission CV (also the more ATS-parseable format). LaTeX-for-submission would need tectonic installed + apply pipeline wired to compile.

---

## ▶ Earlier (Jun 21, persistent-profile connector)
**Persistent-profile LinkedIn connector is BUILT + verified (typecheck + web build green; headless connector smoke test passed).** This replaces the `li_at`-paste path (decision #1 below — done). **The only remaining step is the live run, which needs Hassan at the keyboard for the one-time LinkedIn login.**

**What changed (this session):**
- `browser/context.ts` → added `launchPersistentLinkedInContext({userDataDir})` (`chromium.launchPersistentContext`, stealth + UA/viewport/locale). `launchContext` (cookie path) kept for non-LinkedIn use.
- `browser/linkedin-session.ts` (NEW) → singleton shared context + promise-chain **mutex** (`withLinkedInPage`) so discovery & apply never collide on the profile lock; `linkedinProfileDir()` (default `~/.job-hunter/linkedin-profile`, override `LINKEDIN_PROFILE_DIR`); `isLoggedIn(page)`; `closeLinkedIn()`.
- `linkedin-login.ts` (NEW) + `pnpm --filter @job-hunter/worker login:linkedin` → opens a headful window, waits (5 min) for the user to log in (2FA fine), persists the profile, then reports connected to the web. `logout:linkedin` wipes the profile + reports disconnected.
- `status.ts` (NEW) → worker→web `POST /api/worker/linkedin/status` reporter (shared-secret). Web route resolves the user by `LINKEDIN_USER_EMAIL` or the **sole user**, stores a cookie-LESS marker `{mode:"persistent-profile",host}` via `connectAccount("linkedin", host, …)` (label=host).
- Scraper (`discovery/linkedin-scraper.ts`) + apply (`apply/index.ts`) now drive the persistent profile via `withLinkedInPage` (no `li_at` injection); both throw/handle `NotLoggedInError` and report disconnected. `discovery/index.ts` no longer needs `liAt` from claim.
- Web: connect card (`settings/linkedin-connect-card.tsx`) repurposed → shows the one-time login command + connected status (no cookie paste); `connectLinkedInAction` removed; `disconnectLinkedInAction` kept. `claim` / `apply/next` still send `liAt` (now `null`) — harmless, worker ignores it.
- `.env.example` (+ WEB_API_URL / WORKER_HEADLESS / LINKEDIN_PROFILE_DIR / LINKEDIN_USER_EMAIL) and `.gitignore` (profile dir + debug artifacts) updated.

**Live-run runbook (do this on the Mac, worker STOPPED first — profile dir is single-locked):**
1. `pnpm dev` (web, must be running for the status report + Find-jobs button).
2. `pnpm --filter @job-hunter/worker login:linkedin` → log in in the window → it flips Settings → LinkedIn to "Connected".
3. In the web app (signed in as the same user), click **Find jobs on LinkedIn** → enqueues a `find_jobs` task.
4. `AUTOMATION_DRY_RUN=false pnpm --filter @job-hunter/worker dev` → claims, scrapes via the profile, imports jobs. (Leave `AUTOMATION_DRY_RUN=true` for a no-touch wiring test → returns sample jobs.)

**⚡ Import-speed fix (Jun 21, after first live run):** the first real run scraped 47 jobs but **importing was ~12+ min and timed out** — root causes: (a) the subscription path couldn't find the `claude` CLI → set `CLAUDE_BIN=/Users/hassan/.local/bin/claude` in `apps/web/.env.local`; (b) **architectural** — import ran 2 heavy `claude` CLI calls (parse + score) PER job; the CLI cold-starts a full agent runtime each spawn (10–120s, some `null`/timeout). Fix = **discovery import is now fast + deterministic (no LLM)** via `createDiscoveredJob` (`modules/jobs.ts`, reuses `mockParseJd`/`mockFitScore` heuristics; profile fetched once in the import route). **Heavy AI moved to apply time:** `generateDocumentsForJob` now re-parses the JD with the real model + re-scores + persists back, then tailors. **Verified:** 3 real jobs imported in 2.1s (`imported:3,failed:0`). Import route now returns `{imported,failed,errors}` (no more silent swallow). Scraper JD-opens reduced to `WORKER_DISCOVERY_JD_LIMIT` (default 6) + faster waits. (Known pre-existing: the `claude` CLI occasionally returns `null` → schema-validation error; now only hits apply-time, one job at a time. Worth hardening `client.ts`/`provider.ts` retries later.)

**🧠 Background enrichment (Jun 21, the user's #1 ask — "agent didn't check vs CV, everything ~100%"):** discovery import is fast/heuristic with a **preliminary** score; a new **worker enrich loop** (`services/worker/src/enrich/index.ts`, limit-aware via `scheduler/limit-aware.ts`) calls **`POST /api/worker/enrich/next`** which takes the next not-yet-analyzed job (`parsed_requirements->>'analyzed' IS DISTINCT FROM 'true'`, jsonb — no migration; flag added to `ParsedRequirementsSchema`), runs the REAL AI (parse + fit-vs-CV), persists `{...requirements, analyzed:true}` + real `fitScore`. Jobs page shows "fit · preliminary" (muted) until analyzed. `createJobFromInput` + `generateDocumentsForJob` also stamp `analyzed:true`. **Verified live:** real discriminating scores (Android role→20, backend→58/65) vs the old flat ~100%.
- **Two CLI reliability fixes (root-caused, not guessed):** (1) `completeJSON` now does **3 tries** + includes a raw-output snippet in the error. (2) The real failures were **snippet-only jobs**: `jdParsePrompt` passed the LinkedIn URL → the `claude` CLI (an agent w/ WebFetch) tried to *browse* it, failed the login wall, and replied "paste the full JD." Fixed by (a) prompt now says "work ONLY from the text, never browse, best-effort on sparse text" + dropped the URL, and (b) spawning the CLI with `--disallowedTools WebFetch,WebSearch,Bash,Read,Edit,Write` (pure text→JSON). Full JD is only fetched for top `WORKER_DISCOVERY_JD_LIMIT` (6) cards/location; the rest enrich from the snippet now.

**Decision #2 still open:** package the worker as a launchd/menu-bar background agent so the user doesn't run `pnpm dev` in a terminal.
**Decision #3 still open:** tune Easy-Apply multi-step form selectors (`apply/index.ts#submit` currently stops at `needs_review`).
**Cleanup TODO:** delete the junk **"Test Engineer @ Acme Oy"** job (diagnostic artifact) from the Jobs page.

(Note: a real `li_at` was pasted in chat on a prior Jun 21 session — treat as exposed/rotated; the cookie path is gone now anyway.)


## What this is
Multi-tenant SaaS that auto-tailors CV/cover letter per job, applies on the user's behalf, does LinkedIn outreach at human speed, tracks everything per company, and learns what gets interviews. Full plan: `~/.claude/plans/i-have-created-a-fancy-quiche.md`.

## Locked decisions (from the user)
- **Aggressive CV auto-match**, bounded by a per-user **stretch policy** + recorded in a **claims ledger** (consistency/credibility).
- **AI auth = subscription-first**: default to the user's Claude **Max** sub via the `claude` CLI; API key is the fallback. Built provider-agnostic. (ToS caveat surfaced: subscription auth for an automated app is a gray area.)
- **Applying is gated by Claude token/session limits** (limit-aware scheduler, auto-resumes at reset) — *not* human pacing.
- **Human-speed pacing is for LinkedIn only** (connect/message): caps + jitter + working hours.
- **UI** follows the installed `ui-ux-pro-max` skill → `design-system/job-hunter/MASTER.md` (Swiss minimalism, professional blue `#0369A1`, success green, Plus Jakarta Sans).
- **Workflow:** pause at the end of each phase and ask before continuing.

## Architecture
- **apps/web** (Next.js 15, Vercel): UI + API + AI engine + data layer.
  - `src/lib/ai/` — provider-agnostic Claude engine. `provider.ts` dispatches `mock|api|subscription`; `client.ts` does schema-validated JSON; `engine.ts` = parseJobDescription / scoreFit / tailorCv / generateCoverLetter / draftOutreach; `ats.ts` = deterministic ATS scoring; `errors.ts` = `LlmLimitError` + reset-time parsing; `mock.ts` = offline fallback.
  - `src/lib/db/` — Drizzle schema/client (+ seed). `src/lib/config.ts` — env flags, `isDemoMode`, AI provider resolution. `src/lib/crypto.ts` — AES-256-GCM envelope encryption for sessions.
  - `src/server/store/` — in-memory demo store (repository contract; swap for Drizzle impl). `demo-data.ts` seeds a rich dataset.
  - `src/server/modules/` — domain services (jobs, documents, insights). `src/server/actions.ts` — server actions for mutations.
  - `src/app/(app)/` — dashboard, jobs, applications (Kanban/dnd-kit), companies/[id] hub, documents, outreach, interviews, insights, preferences, settings.
- **services/worker** (Node + Playwright): `runner.ts` routes tasks → `scheduler/limit-aware.ts` (apply) or `scheduler/human-speed.ts` (LinkedIn). `flows/` = per-action handlers (dry-run aware). `queue.ts` = TaskQueue contract + in-memory demo. `browser/` = stealth context + session vault + humanized typing.
- **packages/shared**: Zod schemas + enums = single contract between web, worker, Claude outputs.

## Conventions
- Domain logic in `modules/`/services, framework-agnostic. Provider interfaces for swappable parts (LLM, queue, storage, vault).
- All AI outputs validated against `@job-hunter/shared` Zod schemas (model retries on mismatch).
- Variable jsonb fields validated by Zod so new options need no migration.
- Demo mode (`!DATABASE_URL`) → in-memory store + mock AI, so `pnpm dev` works with zero setup.

## Status
- ✅ Phase 0 foundations, ✅ Phase 1 MVP UI/flows, ✅ Phase 2 worker skeleton (dry-run), ✅ AI provider refactor, ✅ UI design-system applied.
- ✅ **"Make it real" (partial):** ATS-safe **PDF export** (`/api/documents/[id]/pdf`, react-pdf) — verified emits real PDFs; **Supabase auth** wired (`lib/auth/`, middleware, `/sign-in`) with demo fallback — verified demo mode bypasses login; **subscription AI** path live via the `claude` CLI; **docs/SETUP.md** go-live guide.
- ✅ **Verified:** `pnpm -r typecheck` clean; web build = 18 routes incl. `/sign-in`, PDF route, middleware; `next start` → `/dashboard` 200 (demo), `/sign-in` 200, PDF 200 `application/pdf`; worker dry-run shows limit-aware apply + human-speed LinkedIn jitter.
- ✅ **CV import:** upload a PDF on Settings → `unpdf` extracts text → AI structures it into the master profile (`modules/profile-import.ts`, `engine.extractProfileFromText`, `components/profile/import-cv-card.tsx`). Verified: unpdf extraction works, build passes.
- ✅ **LaTeX export:** `/api/documents/[id]/latex` returns self-contained `.tex` (only geometry/enumitem/hyperref). Verified end-to-end.
- ✅ **Postgres persistence (LIVE):** Supabase project `ewqoryygphmjjbiuvsfh` (eu-central-1). Schema applied (14 tables, RLS on). Async `DataStore` interface with `inMemoryStore` + `drizzleStore` (`server/store/`), selected by `config.hasDatabase`; per-user scoping via `getCurrentUser()` (ensures a `public.users` row). All pages/modules/actions/routes are now async. **Verified:** live DB round-trip (insert/read/cascade-delete), build green (pages dynamic), `next dev` → `/dashboard` 307→`/sign-in`, real sign-in form. DB password contains a literal `"` (URL-encoded `%22` in `.env.local`).
- ✅ **Per-user Claude credentials:** Settings → "Your Claude credential" card; each user enters their own API key or subscription token, encrypted via `lib/crypto.ts` into `connected_accounts` (kind=`claude`). `lib/ai/resolve.ts#resolveUserAi()` picks user cred → global env → mock; threaded through `completeJSON`/`completeText`. So every user generates on their own account; two users sharing a key still keep separate profiles/data. (`.env.local` has `AI_PROVIDER=mock`; a user's stored cred overrides it.)
- ✅ **OAuth login:** Google / LinkedIn (`linkedin_oidc`) / GitHub buttons on `/sign-in` + `/auth/callback` route (code exchange) + middleware allows `/auth/*`. User must enable the providers in the Supabase dashboard. Verified the page renders all three + email form, no client errors.
- ✅ **Client/server config split:** fixed `process is not defined` — client code uses `lib/public-config.ts` (NEXT_PUBLIC only); `lib/config.ts` guarded. Verified sign-in client chunk has 0 `process.env` refs.
- ✅ **Data isolation** confirmed: every Drizzle query scoped by authed user id; `/settings` 307-redirects when unauthenticated.
- ✅ **CV templates:** registry of 3 ATS-safe templates (ATS-clean / Modern / Compact) in `server/pdf/templates.ts` with per-template theme (font size, margins, accent, spacing). PDF (`resume-document.tsx`) and LaTeX (`latex.ts`) both render by `doc.templateId`. Per-document picker (`components/documents/template-picker.tsx`) on the job page → `setCvTemplateAction` → `store.setDocumentTemplate` (jsonb merge in Drizzle). Verified the three templates produce distinct output.
- 🎯 **The user's full request list for this thread is now complete:** Postgres persistence, per-user Claude credentials, CV upload→extract, multiple templates, LaTeX, OAuth (Google/LinkedIn/GitHub), the `process` bug fix, and data isolation — all built + verified.
- ✅ **AI reliability fixes:** subscription path has a 120s timeout + clear errors (ENOENT/PATH, timeout, CLI error envelope), maps model ids → CLI aliases (`opus`/`sonnet`/`haiku`), and a **Test connection** button. Relaxed URL validation on CV-extracted fields (the real extraction bug: model returned bare-domain URLs, schema demanded `https://`) + `startDate` optional. Fixed dishonest LinkedIn "Connected" placeholder.
- ✅ **3-tier models** (`config.ai.models`, override via `ANTHROPIC_MODEL_FAST/SMART/MAX`): fast=Haiku (parse/score/test), smart=Sonnet (CV extraction), **max=Opus 4.8 (CV tailoring, cover letters, outreach — the thinking tasks)**.
- ✅ **/profile page** (`components/profile/profile-manager.tsx`): shows the FULL extracted career graph (experiences/projects/skills/education/certs) and a working inline editor (`updateProfileAction`). The Settings "Edit" button (was a no-op) now links here; CV import moved here too.
- ⏭️ **Phase 3 — automated LinkedIn job discovery + apply** (in progress, 3 steps):
  - ✅ **Step 1 — Connect LinkedIn:** generic encrypted connected-account store (`listConnectedAccounts`/`connectAccount`/`getAccountSecret`/`disconnectAccount` on the DataStore, backed by `connected_accounts`). `LinkedInConnectCard` on Settings captures the user's `li_at` cookie → encrypted via `lib/crypto.ts` → stored as kind=`linkedin`. Honest connected/disconnect status. (Worker doesn't consume it yet — that's steps 2–3.)
  - ✅ **Step 2 — Job discovery (verified):** "Find jobs on LinkedIn" button → `discoverJobsAction` enqueues a `find_jobs` task. Worker (`services/worker/src/discovery/`) polls `POST /api/worker/claim` (gets the user's decrypted `li_at` + preferences), scrapes LinkedIn (`linkedin-scraper.ts` — real selectors, needs live-site tuning + `playwright install chromium`) OR returns sample jobs in dry-run, and `POST /api/worker/import-jobs` imports each AS THAT USER via `runAsUser` (ALS) → `createJobFromInput` parses + scores. Worker APIs secured by `WORKER_SHARED_SECRET`. **Verified live:** seeded a `find_jobs` task → claim (401 without secret) → import → 2 jobs landed parsed + fit-scored, scoped to the user; cleaned up.
  - ✅ **Step 3 — Auto-apply (verified):** "Auto-apply (LinkedIn)" button on a job → `autoApplyAction` generates the tailored CV/cover (Claude-paced) + enqueues an `apply_linkedin` task. Worker `ApplyRunner` polls `POST /api/worker/apply/next` (web renders the CV to a PDF + returns it base64 with the job + `li_at`), opens Easy Apply + attaches the CV (human-paced jitter), then `POST /api/worker/apply/report` flips the application → `applied`. **Verified live:** seeded job+CV+task → apply/next returned a valid 2.4KB CV PDF → report → application `applied` + `applied_at` set + task `succeeded`; cleaned up. Honest limit: multi-step Easy Apply question forms vary per job, so real submission stops at `needs_review` rather than guessing; dry-run simulates success.
  - ToS/ban risk accepted (human-speed pacing + caps + kill-switch).
- 🎉 **Phase 3 (LinkedIn automation) complete** — connect → discover → apply, all three steps built + verified against the live DB.
- 🔧 **Live-tuning in progress (with the user):** standalone diagnostic `services/worker/src/debug-linkedin.ts` (`pnpm --filter @job-hunter/worker debug:linkedin` with `LI_AT=...`) navigates LinkedIn job search, prints selector-match counts, and saves `linkedin-debug.html` + `.png` for the user to share so selectors can be tuned. `launchContext` is now headful-by-default (`WORKER_HEADLESS` to override) with stronger stealth. Worker auto-loads `services/worker/.env` (`load-env.ts`); shared secret written to both `.env` files. User ran it → tuned `linkedin-scraper.ts` to the REAL logged-in DOM: cards `li[data-occludable-job-id]`, title `.artdeco-entity-lockup__title`, company `__subtitle`, location `__caption`; scrolls the virtualized list, then opens top-8 for full JD. Search now covers **Finland + the EU** (per-location loop; default `["Finland","European Union"]`); added a **Search locations** editor on Preferences (`updatePreferenceLocationsAction`). Worker tsconfig lib += DOM (for `page.evaluate` callbacks). NEXT: user re-runs `debug:linkedin` to confirm cards extract, then run the real discovery loop; then tune Easy-Apply selectors + multi-step forms.
- ⏳ **Other roadmap:** Inngest background jobs, Google Calendar/web-push reminders, RLS policies, learning-loop wiring to live events.
- ⏳ Also not yet: Inngest functions, real Playwright flows, Google Calendar/web-push, RLS policies (app uses the postgres role which bypasses RLS; add policies before exposing PostgREST).

## Next steps (proposed)
1. Verify: `pnpm install && pnpm typecheck && pnpm build`; boot `pnpm dev` and click through the flow.
2. Phase 3: LinkedIn outreach drafting + queueing UI.
3. Phase 4: learning-loop wiring to live events.
4. Wire production: Supabase auth + Drizzle repositories + Inngest + PDF rendering.

## How to run
```bash
pnpm install
pnpm dev                                   # web → http://localhost:3000
pnpm --filter @job-hunter/worker dev       # worker (dry-run)
pnpm typecheck
```
