# Job Hunter

AI that tailors your CV and cover letter to every job, applies on your behalf, does LinkedIn outreach at a human pace, tracks every company in one place, and **learns** what gets you interviews.

> **Status:** Phase 0 (foundations) + Phase 1 (MVP) + Phase 2 (automation worker skeleton) built. Runs in **demo mode** (sample data + mock AI) with zero setup.

## Stack

- **Web:** Next.js 15 (App Router) + TypeScript, Tailwind v4 + shadcn-style UI (design system from `design-system/job-hunter/MASTER.md`).
- **Data:** Postgres + Drizzle (production) / in-memory store (demo). Multi-tenant, RLS-ready.
- **AI:** Claude — provider-agnostic (`mock` | `api` | `subscription`). Subscription mode drives your Max plan via the `claude` CLI; API mode is pay-per-token.
- **Automation worker:** Node + Playwright. Limit-aware applying + human-speed LinkedIn outreach.
- **Monorepo:** pnpm workspaces + Turborepo.

## Quick start

```bash
pnpm install
pnpm dev            # web on http://localhost:3000 (opens to /dashboard)
```

No env needed for demo mode. To go live, copy `.env.example` → `apps/web/.env.local` and set `DATABASE_URL` + a Claude provider. See `.env.example` for the AI provider options and the ToS note on subscription mode.

```bash
pnpm --filter @job-hunter/worker dev   # run the automation worker (dry-run by default)
pnpm typecheck                          # typecheck all packages
pnpm build                              # production build
```

## Layout

```
apps/web          Next.js app (UI + API + AI engine + data layer)
services/worker   Playwright automation worker (apply + outreach)
packages/shared   Zod schemas + types shared across web & worker
design-system/    Persisted ui-ux-pro-max design system (source of truth for UI)
docs/HANDOFF.md   Living status + how to resume in a new session
```

See **[docs/HANDOFF.md](docs/HANDOFF.md)** for architecture, conventions, and what's next.
