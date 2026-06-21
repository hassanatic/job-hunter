# CLAUDE.md

AI job-hunter SaaS. **When resuming, read `docs/HANDOFF.md` first** — it holds architecture, conventions, status, and next steps so you don't re-read the whole repo. Full plan: `~/.claude/plans/i-have-created-a-fancy-quiche.md`.

## Run
```bash
pnpm install
pnpm dev                                 # web → http://localhost:3000 (demo mode, no env needed)
pnpm --filter @job-hunter/worker dev     # automation worker (dry-run)
pnpm typecheck                           # before committing
```

## Monorepo
- `apps/web` — Next.js 15 (App Router, TS): UI + API + AI engine + data layer.
- `services/worker` — Node + Playwright automation (apply + outreach).
- `packages/shared` — Zod schemas/types: the contract for web, worker, and Claude outputs.
- `design-system/job-hunter/MASTER.md` — UI source of truth (from the `ui-ux-pro-max` skill).

## Key conventions
- Domain logic lives in `apps/web/src/server/modules/*` (framework-agnostic) + `server/actions.ts`. UI calls these, not the DB directly.
- AI is provider-agnostic in `apps/web/src/lib/ai/` (`mock | api | subscription`); all outputs validated by shared Zod schemas. Subscription = the user's Claude Max via the `claude` CLI (default); API key is fallback.
- Demo mode (no `DATABASE_URL`) → in-memory store + mock AI. Production swaps the same repository surface for Drizzle.
- Applying is gated by **Claude limits** (auto-resume at reset); **human-speed pacing is LinkedIn-only**.
- Aggressive CV auto-match is bounded by the **stretch policy** and recorded in the **claims ledger**.

## Workflow preference
Pause at the end of each phase and ask the user before continuing. Update `docs/HANDOFF.md` at each phase boundary.
