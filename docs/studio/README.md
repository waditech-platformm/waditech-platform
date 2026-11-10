# WadiTech AI Operations Studio — v1

Internal workspace at `/{ar|en}/studio`, inside the existing platform but separate from student and parent portals. Students and parents never get Studio access (`defaultStudioRole` maps only `super_admin` → owner and `admin` → admin; other staff need an explicit membership).

## v1 flow (ready for review)

Arabic or English request → **orchestrator** (`parseRequest`) → **writer** (template by default, swappable LLM) → campaign brief + tasks + calendar + bilingual drafts per channel → **render worker** (PNG designs, MP4 reel + SRT) → editor submits → reviewer **approves an exact version** → owner/admin **schedules (manual)** → **publishing pack** ZIP.

| Step | Where | Notes |
|---|---|---|
| Request | `/studio/new` | Example request is prefilled. Parser counts posts/carousels/reels/ads/stories, duration, channels and program in AR/EN (duals such as «نسختين», Arabic digits). |
| Brief, tasks, calendar | `/studio/campaigns/[id]` | Facts flagged `verify` (e.g. the flyer's start date 26-09-2026 that has passed, "20 students", "120 hours") are **never** used in copy: they appear as open questions. |
| Designs | worker → `.studio-data/files/renders/<job>/` | 1080×1350 feed (AR + EN), 1080×1920 story/ad placement, 5-slide carousels. Chromium renders the HTML templates, so Arabic shaping and RTL are correct; numbers and @handles are bidi-isolated. |
| Reel | worker → MP4 1080×1920, 30 fps, H.264 + silent AAC, `reel-ar.srt`, `reel-en.srt` | Consented lab clips with logo, on-screen text, burned-in Arabic subtitles and an end card. No music, so there are no audio-rights issues; add licensed audio later. |
| Review | `/studio/campaigns/[id]/items/[did]` | Approval binds `{versionId, sha256 hash, channels, account, date, budget}`. Any edit or re-render creates a new version, revokes older approvals and returns the item to draft. Nobody can approve a version they edited. |
| Pack | `GET /api/studio/campaigns/[id]/pack` | Built on the server at download time. It contains only items whose current version hash equals an unrevoked approval. Includes README-AR/EN, `manifest.json` (hashes, approver, files with sha256), captions per channel, UTM links and `ad-setup.txt`. |

## Roles (server-enforced in `features/studio/service.ts`)

| | view | create/edit/render/submit | approve | publish/pack | spend | consent | members |
|---|---|---|---|---|---|---|---|
| owner | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| admin | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | |
| editor | ✓ | ✓ | | | | | |
| reviewer | ✓ | | ✓ | | | | |
| viewer | ✓ | | | | | | |

Ad **copy** approval and ad **budget** approval are separate. A budget needs `manage_spend` and must be within the approved cap (default 0 JOD, so nothing can be spent until the owner sets a cap). Generation cost (USD, model usage) and ad budget (JOD) are tracked and shown separately.

## Decisions and assumptions (v1)

1. **Persistence = private file store** (`.studio-data/`, git-ignored), not Supabase. Applying a migration to staging requires the owner's approval (handoff §4), and this machine has no Docker or local Postgres. The equivalent Supabase schema with RLS, an approval RPC and a version trigger is ready in [`0011_studio.proposed.sql`](0011_studio.proposed.sql). It is not in `supabase/migrations`, so nobody applies it by accident.
2. **Auth:** a platform (Supabase) sign-in is reused and mapped through Studio memberships. A **local demo sign-in** (five roles) exists for development. It is refused when `APP_ENV=production`, and the session is an HMAC-signed, httpOnly cookie with an 8-hour expiry.
3. **Files** are served only through `/api/studio/files/[id]`. Access needs both a 10-minute HMAC-signed link and a Studio session, and the path is confined to the store or `public/media`.
4. **Model provider:** the default is `template` (offline, $0, deterministic, writes only verified facts). When `AI_PAID_ENABLED=true` and a key are set (owner approval required), the existing `server/ai` provider (Anthropic or OpenAI) refines headlines and bodies. Its output is zod-validated with a template fallback and limited by the generation cap.
5. **Background work:** renders run in a detached Node process (`scripts/studio/render-worker.mjs`) that uses Playwright's Chromium plus system `ffmpeg`. Each job writes `jobs/<id>.result.json`, which the app folds in on the next read. The worker never touches the network. Renders are idempotent: one running job per item.
6. **Student media:** lab media from `public/media` is seeded as `consent=granted`, based on the owner's confirmation of 6 Nov 2026 (per-item records still pending). Imported media (`scripts/studio/import-media.mjs`) is always `pending`. Renders and packs skip any student media that is not `granted`.
7. **Connectors:** none are live in v1. Instagram and Facebook show `manual_package`; Meta Ads and LinkedIn Ads show `not_connected`. Each connector lists what works now and what it needs. Those needs come from general platform knowledge and must be checked against the current official Meta and LinkedIn docs at the start of v2.

## Run it

```bash
npm ci
npm run dev            # http://localhost:3000/ar/studio  (demo sign-in on the login page)
```
Requires `ffmpeg` on PATH (or `STUDIO_FFMPEG`) and Playwright Chromium (`npx playwright install chromium`).

Tests: `npm test` (unit, includes `tests/unit/studio.test.ts`) and `E2E_BASE_URL=http://localhost:3000 npm run test:studio` (Playwright acceptance flow, no Postgres needed).

Import media (with the app stopped): `node scripts/studio/import-media.mjs <extracted-folder> "WhatsApp export 2026-11-03"`.
