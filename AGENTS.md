<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Shared instructions for coding agents (Claude Code, Codex, others)

## Project
- WadiTech Academy platform: Next.js 16 App Router, React 19, TypeScript strict, Tailwind 4, Supabase. Architecture and rules: `docs/` and `HANDOFF_FOR_NEW_CHAT.md` (when present).
- **AI Operations Studio** (internal marketing/ops workspace): `app/[locale]/studio`, `features/studio`, `app/api/studio`, `scripts/studio`. Read `docs/studio/README.md` first.

## Owner's hard rules (never break)
1. Never touch the production site, its DNS or hosting, or the existing waditech.co Supabase project.
2. Ask the owner first before: a DNS change, a migration on staging, a production deploy, live payments, paid AI (`AI_PAID_ENABLED=true`), real user accounts, publishing to social accounts, or spending on ads.
3. No invented statistics, testimonials, partners or counts. Demo data must be labelled.
4. Student photos and videos are used externally only with `consent = granted`.
5. The official logo is used exactly as supplied (resizing only).
6. Secrets stay server-side and are never pasted into chat or committed.
7. Never claim tests passed without running them.

## Git collaboration between agents
- Git is the shared source of truth. Work on your own branch or worktree (`claude/<topic>`, `codex/<topic>`). Never edit the same files or migrations in parallel.
- Default roles: Claude Code builds the first implementation, and Codex reviews architecture, security, user flows and tests. The roles can be swapped.
- Every hand-off is recorded in `docs/agent-handoff.md`: goal, branch, commit, changed files, verification commands with results, open decisions, and the next step for whoever picks it up.
- A reviewer works on the stated commit and records actionable findings with file paths. Fixes go on a separate branch when assigned.
- Commit with the attribution trailer of the agent that wrote the change. Merge to `main` only after tests pass and the owner has approved any migration.

## Commands
`npm run dev` · `npm run build` · `npm run typecheck` · `npm run lint` · `npm test` (unit) · `npm run test:db` (needs the local stack) · `npm run test:e2e` (needs the local stack) · `npm run test:studio` (needs a running app only).
