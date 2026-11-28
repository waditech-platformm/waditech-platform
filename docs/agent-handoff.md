# Agent hand-off log

Newest first. Every entry lists: goal · branch · commit · changed files · verification commands and results · open decisions · next step.

---

## 2026-11-11 — Studio v1.0.1: self-review fixes + media import (Claude Code)

**Goal:** close the gaps found while self-reviewing v1, before the Codex review. **Branch:** `claude/mvp` · **Commit:** see `git log` (the commit after `833ca2a`).

**Changes**
- `features/studio/store.ts`: a render job with no result after 10 minutes is marked `failed`. Previously a crashed worker blocked the item forever, because renders are idempotent per item.
- `features/studio/service.ts` and `actions.ts`, plus the item page: captions are now editable per channel.
  - Untouched captions follow body edits; only captions that actually changed override.
  - A save with no changes is refused (`no_changes`), so it no longer creates a new version and revokes the approval.
  - Textarea CRLF is normalised.
- `app/[locale]/admin/layout.tsx`: a Studio link in the admin menu.
- Library thumbnails are lazy-loaded, since the library now holds about 190 assets.
- 2 new unit tests: the caption rules and the stuck-job timeout.

**Data (local, git-ignored)**
- Imported the two remaining WhatsApp exports of 3 Nov (100 + 61 files) with `scripts/studio/import-media.mjs`.
- 172 assets are now `consent = pending` and blocked from any external use until the owner grants consent.
- PowerShell `Expand-Archive` silently skipped 79 of the 100 entries (WhatsApp file names contain a narrow no-break space). Entries were extracted one by one with .NET and cleaned-up names.

**Verification**
| Command | Result |
|---|---|
| `npx tsc --noEmit` | 0 errors |
| `npx eslint` (Studio + admin layout + tests) | 0 problems |
| `npx vitest run tests/unit` | 46/46 (12 Studio) |
| `npm run build` | OK, no warnings |
| `npx playwright test -c playwright.studio.config.ts` against `next start` with `STUDIO_DATA_DIR` set to a temp folder | 9/9 |
| Browser: `/ar/studio/library` on the real local data | 172 pending items listed, no overflow |

Not verified: the admin-menu Studio link in the browser. It needs a platform admin sign-in (staging Supabase); it was typechecked and built only.

**Open decisions:** unchanged from v1 (below). **Next step:** Codex review of `claude/mvp` HEAD.

---

## 2026-11-10 — Studio v1 (Claude Code → reviewer: Codex)

**Goal:** WadiTech AI Operations Studio, release 1. Ashraf can run it, create the Future Makers campaign from an Arabic request, preview and download the designs and the reel, approve a specific version, and download the publishing pack.

**Branch:** `claude/mvp` (from `main` @ `ea02fa2`) · **Commit:** `1022d0f`

**Changed files**
- `features/studio/*`: domain types, permissions, Arabic/English request parser, template writer + swappable LLM refine (`writer.ts`), private file store, versioning and approvals, service (all server-side checks), signed file links, publishing pack + ZIP writer, UI strings (AR/EN), UI pieces.
- `app/[locale]/studio/**`: login (platform or local demo), dashboard, new request, campaign, item review, brand & assets.
- `app/api/studio/files/[id]` (signed, session-checked, Range support), `app/api/studio/campaigns/[id]/pack`.
- `scripts/studio/render-worker.mjs` (Chromium designs + ffmpeg reel, background process), `scripts/studio/import-media.mjs`.
- `tests/unit/studio.test.ts` (10 tests), `tests/e2e-studio/studio.spec.ts` (9), `playwright.studio.config.ts`.
- Docs: `docs/studio/README.md`, `docs/studio/0011_studio.proposed.sql` (not applied), `AGENTS.md` (shared rules), `CLAUDE.md`, this file, `CHANGELOG.md`, `docs/AGENT_SKILL_EXECUTION_LOG.md`.
- Config: `.gitignore` (`.studio-data/`), `.env.example` (`STUDIO_*`), `package.json` (`test:studio`, `studio:render`).

**Verification (run on Windows 11, Node 26.13, ffmpeg 9.0.2, 10 Nov 2026)**

| Command | Result |
|---|---|
| `npx tsc --noEmit` | 0 errors |
| `npx eslint .` | 0 errors (2 warnings, both pre-existing outside the Studio) |
| `npx vitest run tests/unit` | 44/44 passed (including 10 Studio tests) |
| `npm run build` | OK, no warnings; 8 Studio routes |
| `E2E_BASE_URL=http://localhost:3000 npx playwright test -c playwright.studio.config.ts` | 9/9 passed on the **production build** (`next start`) and also on `next dev` |
| Manual (browser pane) | Arabic request → 7 items; renders (PNG AR/EN, carousel, 15 s MP4 1080×1920 that plays in the page); editor submit → reviewer approve → reviewer gets 403 on the pack → owner schedules and downloads a 7 MB ZIP (2 included, 5 excluded); `Expand-Archive` opens it; mobile 375–390 px with no overflow in AR or EN |

Not run: `npm run test:db` and `npm run test:e2e` (the platform suites). They need the Docker-free local Postgres stack, which is bash/Linux-based and not set up on this Windows machine. The Studio does not change any platform table or migration.

**Integration status**
- Instagram, Facebook, LinkedIn: `manual_package` (the publishing pack). Nothing is published automatically.
- Meta Ads, LinkedIn Ads: `not_connected`. The ad budget cap defaults to 0 JOD, so no spend can be approved.
- LLM: off (`template` writer, $0). Enabling it needs `AI_PAID_ENABLED=true` and owner approval.
- Video generation providers: not used. The reel is composed only from consented lab clips.

**Data**
- `.studio-data/` (git-ignored) is seeded with the WadiTech brand, the Future Makers program (facts from the official flyer; time-sensitive ones flagged `verify`), the logo, 9 lab clips and 6 lab photos (consent granted per the owner's 6 Nov confirmation).
- It also holds 11 videos imported from the owner's WhatsApp export of 2 Nov, marked **consent pending** (not usable externally until granted).

**Open decisions for the owner**
1. Approve moving the Studio from the file store to Supabase (`docs/studio/0011_studio.proposed.sql`) on staging.
2. Confirm the next Future Makers intake date (the flyer's 26-09-2026 has passed) and the final landing page (currently `https://app.waditech.co/ar/scholarships`).
3. Grant or deny consent for the imported WhatsApp media, item by item.
4. Set an ad budget cap before any ad budget can be approved.
5. v2: provide Meta Business / Page admin and LinkedIn page admin access when we reach the connector step.

**Next step for the reviewer (Codex)**
Check out `claude/mvp` at the commit above. Review:
- `features/studio/service.ts`: approval binding, revocation and idempotent scheduling
- `pack.ts`: approved-only gating
- `auth.ts` and `files.ts`: cookie and link signing, path confinement
- the render worker's handling of untrusted text: it is HTML-escaped before Chromium renders it

Record findings with file paths below, and make any fixes on a `codex/studio-review` branch.

---

## 2026-11-28: Claude Code, platform (merged to `main`, not this branch)

**Goal:** production cleanup of the public site, one account page, and payment tickets instead of card checkout (Jordan: no Stripe).

**Where:** PR #1 (`feature/ui-refresh-2026-11`, merge `ea02fa2`) and PR #2 (`feature/production-cleanup-tickets`, merge `9e2d378`), both merged into `main` with owner approval and deployed to app.waditech.co. Nothing from this work is on `claude/mvp`.

**What changed (PR #2)**
- All `is_test_data` rows are hidden from public pages, menus and sitemap (`lib/visibility.ts`, env `SHOW_TEST_DATA`, default false; the local stack and CI set true). The dev banner and the demo labels are removed from public UI; admin still shows "Test data, not public".
- `/login` is the single account page with "I have an account" / "I'm new here" tabs; `/register` redirects to `/login?mode=join`.
- Payment tickets: migration `supabase/migrations/20261128001200_payment_tickets.sql` (**applied to staging with owner approval**). Families submit method and reference (`submit_payment_ticket`); admins confirm or reject in `/admin/payments` (`admin_confirm_payment_ticket`, `admin_reject_payment_ticket`); payment details live in `payment_settings`. `PAYMENTS_PROVIDER` defaults to `manual`.

**Verification:** CI on PR #2 green (typecheck, lint, 34 unit, DB/RLS including 3 new ticket tests, build, full Playwright including the ticket flow and account tabs). Live check after deploy: no demo text on /en, /ar, programs, trainers, news; `/en/register` 307 to `/en/login?mode=join`; hidden demo program page 404.

**Heads-up for this branch**
- `main` already has migrations `20261107001100_public_schools.sql` (0011) and `20261128001200_payment_tickets.sql` (0012). The proposed `docs/studio/0011_studio.proposed.sql` must be renumbered after 0012 before it is applied.
- Rebase or merge `main` into `claude/mvp` before opening its PR; expect touch points in `messages/en.ts`, `messages/ar.ts`, `lib/env.ts` and `components/layout/site-header.tsx`.

**Open for the owner:** enter CliQ alias, IBAN, wallet and cash details in `/admin/payments`; confirm Vercel env has `PAYMENTS_PROVIDER` unset or `manual` and no `SHOW_TEST_DATA`; publish real programs and trainers (public pages are empty until then).
