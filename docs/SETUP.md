# Setup & Go-Live Guide

Three levels, from zero-config demo to a fully persistent, multi-user deploy.

---

## Level 0 — Demo (zero config)

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

Sample data + mock AI. Nothing to configure. Good for exploring the UI.

---

## Level 1 — Real AI on your own jobs (no database)

Make the AI real so it generates genuinely tailored CVs/cover letters from real job descriptions, downloadable as ATS-safe PDFs. Data lives in memory (resets when the server restarts) — fine for trying it on real postings.

Create `apps/web/.env.local`:

**Option A — your Claude Max subscription (your choice; note the ToS caveat):**
```bash
# One-time: generates a 1-year OAuth token tied to your Max plan
claude setup-token
# Paste the printed token:
CLAUDE_CODE_OAUTH_TOKEN=sk-ant-oat01-...
AI_PROVIDER=subscription
```
> The `claude` CLI must be installed and logged in on the machine running the web app. Subscription auth is intended for Claude Code/claude.ai; using it for an automated app is a ToS gray area that can flag your account — your call. Applying auto-pauses and resumes when subscription limits reset.

**Option B — API key (sanctioned, ~cents per application):**
```bash
ANTHROPIC_API_KEY=sk-ant-...
AI_PROVIDER=api
```

Then:
```bash
pnpm dev
```
Add a real job (paste the description) → Generate → download the tailored PDF. This works today.

---

## Level 2 — Persistent + multi-user (Supabase Postgres + Auth)

> Status: the schema (`apps/web/src/lib/db/schema.ts`) and auth wiring are in place. Swapping the in-memory store for the Drizzle/Postgres repository is the next implementation step — best done with the database connected so it's tested end-to-end (see HANDOFF "Next steps").

1. Create a free **Supabase** project → Project Settings → API & Database.
2. Add to `apps/web/.env.local`:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...
   DATABASE_URL=postgresql://...      # pooled
   DIRECT_URL=postgresql://...        # direct (for migrations)
   ENCRYPTION_KEY=$(openssl rand -base64 32)   # encrypts connected-account sessions
   ```
3. Push the schema:
   ```bash
   pnpm db:push        # or: pnpm db:generate && pnpm db:migrate
   pnpm db:seed        # optional: seed your profile
   ```
4. Enable **Row-Level Security** on the tables (policy: `user_id = auth.uid()`).
5. Restart `pnpm dev`. With Supabase configured, the app now requires sign-in (`/sign-in`); without it, demo mode and single-user mode keep working.

---

## Automation worker

```bash
pnpm --filter @job-hunter/worker dev   # dry-run by default
```
Env (worker `.env`): `AUTOMATION_ENABLED=true` to process tasks, `AUTOMATION_DRY_RUN=false` to actually submit (careful), plus the same Claude credentials. Applying is gated by Claude limits; LinkedIn actions are human-speed paced.

---

## Deploy (free tier)

- **Web → Vercel:** import the repo, root `apps/web`, set the env vars above. Builds on the Hobby tier.
- **DB/Auth/Storage → Supabase** free tier.
- **Worker → Railway/Render/Fly** free tier (needs a long-running Node process + Playwright; Vercel can't host it).
- **Background jobs → Inngest** free tier (wire generation/reminders here — not yet implemented).
