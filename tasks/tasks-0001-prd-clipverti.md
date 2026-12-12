## Relevant Files

Paths assume a pnpm monorepo and a Next.js (App Router) web app deployed to Cloudflare. If the framework changes, keep the same folder roles and adjust the paths.

**Design references**

- `tasks/0001-design-spec-clipverti.md` - Design spec: tokens, components, screen status, copy and claims rules, defects in the reference.
- `tasks/design/DESIGN.md` (dark-only design system), `tasks/design/dark/` and `tasks/design/light/` (each with `code.html` and `screen.png`) - Supplied design reference in both themes. Examples only; do not copy `code.html` into production.

**Prototype (Task 1.0)**

- `prototype/README.md` - Decisions, results, cost table, and the go/no-go note for the clip-quality gate.
- `prototype/run.ts` - Runs the full prototype pipeline on one video.
- `prototype/stages/transcribe.ts` - Word-level transcript with speaker labels.
- `prototype/stages/analyze.ts` - Shot, silence, and face detection.
- `prototype/stages/select-clips.ts` - Asks the LLM for candidate clips and validates the JSON it returns.
- `prototype/stages/snap-cuts.ts` - Moves clip start and end to word, sentence, and shot boundaries.
- `prototype/stages/snap-cuts.test.ts` - Unit tests for `snap-cuts.ts`.
- `prototype/stages/reframe.ts` - Vertical crop with smoothing and a blurred-background fallback.
- `prototype/stages/render.ts` - Frame-accurate FFmpeg render.
- `prototype/eval/picks-comparison.md` - Editor picks versus app picks for each test video.
- `prototype/costs/cost-log.csv` - Cost per stage per video, used to set prices.

**Shared package**

- `packages/shared/src/presets/platforms.ts` - Per-platform presets (aspect ratio, length range, safe zones, caption style, post-copy style).
- `packages/shared/src/presets/platforms.test.ts` - Checks every preset has all required fields and valid values.
- `packages/shared/src/types.ts` - Types for User, Project, Clip, Job, CreditLedger entry.
- `packages/shared/src/progress-messages.ts` - Maps pipeline stages to plain-language messages.

**Web app and API (`apps/web`)**

- `apps/web/wrangler.jsonc` - Cloudflare configuration (D1, R2, Queues, Workflows bindings).
- `apps/web/migrations/0001_init.sql` - Initial database schema.
- `apps/web/src/db/client.ts` - Database access helper.
- `apps/web/src/lib/auth/otp.ts` - Email one-time code and magic link logic.
- `apps/web/src/lib/auth/otp.test.ts` - Tests for `otp.ts`.
- `apps/web/src/lib/auth/session.ts` - Session cookies and current-user helper.
- `apps/web/src/lib/auth/authorize.ts` - Checks that a record belongs to the signed-in user.
- `apps/web/src/lib/auth/authorize.test.ts` - Tests that one user cannot reach another user's data.
- `apps/web/src/app/(auth)/login/page.tsx` - Login screen.
- `apps/web/src/app/api/account/route.ts` - Account deletion endpoint.
- `apps/web/src/lib/i18n/en.ts` - All English interface text.
- `apps/web/components.json` - shadcn/ui configuration (created by `npx shadcn@latest init`).
- `apps/web/src/components/ui/` - shadcn/ui components copied in by the CLI (button, input, checkbox, switch, badge, card, dialog, alert-dialog, drawer, sheet, dropdown-menu, tabs, slider, radio-group, toggle-group, input-otp, select, form, progress, carousel, resizable, sonner, alert, skeleton, tooltip, scroll-area, table, separator, avatar). Edit only to apply tokens and design spec fixes.
- `apps/web/src/lib/utils.ts` - The `cn()` class-name helper that shadcn/ui components use.
- `apps/web/src/styles/globals.css` - Tailwind CSS v4 setup (no `tailwind.config.js`), imports `tokens.css`, and exposes the tokens to Tailwind.
- `apps/web/src/styles/tokens.css` - Design tokens (colour, type, spacing), one set per theme, under the variable names shadcn/ui expects (design spec Section 3.1.1).
- `apps/web/src/lib/config.ts` - Reads the app address, email sender, and support, legal, and takedown addresses from configuration. Nothing hard-codes clipverti.com.
- `apps/web/src/lib/theme/theme.ts` - Reads, sets, and remembers the theme, and sets it before first paint.
- `apps/web/src/components/theme/ThemeToggle.tsx` - Theme choice (Light, Dark, System) in the account menu, built with the shadcn/ui `DropdownMenu`.
- `apps/web/public/manifest.webmanifest` - PWA manifest (name "Clipverti").
- `apps/web/public/brand/` - Clipverti logo, wordmark, favicon, and app icons (including a maskable icon).
- `apps/web/src/sw.ts` - Service worker that caches the app shell.
- `apps/web/src/components/shell/DesktopShell.tsx` - Desktop layout with top navigation bar.
- `apps/web/src/components/shell/MobileShell.tsx` - Mobile layout with bottom tab bar (custom component).
- `apps/web/src/components/shell/ResponsiveShell.tsx` - Chooses the right shell for the device.
- `apps/web/src/components/pwa/InstallPrompt.tsx` - Friendly Add to Home Screen prompt.
- `apps/web/src/app/api/uploads/route.ts` - Creates upload sessions and signed part URLs.
- `apps/web/src/lib/upload/resumable.ts` - Browser-side chunked, resumable upload.
- `apps/web/src/lib/upload/resumable.test.ts` - Tests for resume and retry behaviour.
- `apps/web/src/components/upload/UploadDropzone.tsx` - Desktop drag-and-drop upload (custom dropzone with a shadcn/ui `Button`).
- `apps/web/src/components/upload/UploadPicker.tsx` - Mobile gallery and file picker upload.
- `apps/web/src/components/upload/UploadConfirmation.tsx` - Rights confirmation shown before processing starts.
- `apps/web/src/lib/consent/record.ts` - Records and checks upload confirmations.
- `apps/web/src/lib/consent/record.test.ts` - Tests that processing cannot start without a confirmation.
- `apps/web/src/lib/captions/srt.ts` - Parses and validates an optional caption (.srt) file.
- `apps/web/src/lib/captions/srt.test.ts` - Tests for `srt.ts`.
- `apps/web/src/lib/media/probe.ts` - Checks uploaded files are valid video within limits.
- `apps/web/src/lib/media/probe.test.ts` - Tests for `probe.ts`.
- `apps/web/src/app/projects/page.tsx` - Project list.
- `apps/web/src/app/projects/[id]/page.tsx` - Project detail and status.
- `apps/web/src/app/api/projects/route.ts` - Project endpoints.
- `apps/web/src/components/platforms/PlatformPicker.tsx` - Platform selection screen for both layouts, as shadcn/ui `Checkbox` cards.
- `apps/web/src/components/review/DesktopReview.tsx` - Desktop review: grid, timeline, inspector (`Resizable` panels).
- `apps/web/src/components/review/MobileReview.tsx` - Mobile review: swipeable cards (`Carousel`), bottom sheets (`Drawer`).
- `apps/web/src/components/review/reviewStore.ts` - Shared review state used by both layouts.
- `apps/web/src/components/review/TrimControl.tsx` - Trim handles that snap to word boundaries.
- `apps/web/src/components/review/CaptionEditor.tsx` - Tap a word, type a fix.
- `apps/web/src/lib/captions/retime.ts` - Recalculates caption timing after a word is edited.
- `apps/web/src/lib/captions/retime.test.ts` - Tests for `retime.ts`.
- `apps/web/src/components/review/AudioPanel.tsx` - The four audio choices, voiceover recording, music picker.
- `apps/web/src/lib/audio/ducking.ts` - Lowers music while someone speaks.
- `apps/web/src/lib/audio/ducking.test.ts` - Tests for `ducking.ts`.
- `apps/web/src/app/api/clips/route.ts` - Clip list and update endpoints (keep, remove, trim, captions, audio).
- `apps/web/src/app/api/export/route.ts` - Single download and Download all.
- `apps/web/src/lib/export/naming.ts` - Predictable file names (project, clip number, platform).
- `apps/web/src/lib/export/naming.test.ts` - Tests for `naming.ts`.
- `apps/web/src/lib/share/webShare.ts` - Share sheet helper with download fallback.
- `apps/web/src/lib/billing/ledger.ts` - Append-only credit ledger; balance is the sum.
- `apps/web/src/lib/billing/ledger.test.ts` - Tests for `ledger.ts`.
- `apps/web/src/lib/billing/packs.ts` - Pack definitions and prices.
- `apps/web/src/app/api/webhooks/billing/route.ts` - Payment provider webhook that adds credits.
- `apps/web/src/components/credits/CreditBalance.tsx` - Balance display and the buy-pack screen.
- `apps/web/src/lib/abuse/trial-limits.ts` - Limits free-trial abuse.
- `apps/web/src/lib/abuse/trial-limits.test.ts` - Tests for `trial-limits.ts`.
- `apps/web/src/app/admin/page.tsx` - Internal admin tool (look up, disable, delete content).
- `apps/web/src/app/(legal)/terms/page.tsx` - Terms of Service.
- `apps/web/src/app/(legal)/privacy/page.tsx` - Privacy Policy.
- `apps/web/src/app/(legal)/acceptable-use/page.tsx` - Acceptable Use policy.
- `apps/web/src/app/(legal)/takedown/page.tsx` - Takedown and repeat-infringer process.

**Orchestration and processing**

- `services/orchestrator/src/clip-workflow.ts` - Runs the pipeline stages in order with per-stage retries.
- `services/orchestrator/src/clip-workflow.test.ts` - Tests for stage order, retries, and failure handling.
- `services/orchestrator/src/notify.ts` - In-app, email, and push notification when clips are ready.
- `services/orchestrator/src/retention.ts` - Scheduled deletion of old sources and clips.
- `services/orchestrator/src/cost.ts` - Records processing cost by stage.
- `services/processing/` - Code and container image that run on the pay-per-use GPU provider.
- `services/processing/stages/ingest.ts` - Proxy and audio extraction.
- `services/processing/stages/transcribe.ts` - Transcription.
- `services/processing/stages/analyze.ts` - Shot, silence, and face detection.
- `services/processing/stages/select-clips.ts` - LLM clip selection.
- `services/processing/stages/snap-cuts.ts` - Boundary snapping (ported from the prototype).
- `services/processing/stages/reframe.ts` - Reframing.
- `services/processing/stages/captions.ts` - Caption data and styles.
- `services/processing/stages/render.ts` - Final FFmpeg render.

### Notes

- Unit tests go alongside the code they test (for example `ledger.ts` and `ledger.test.ts` in the same folder).
- Run tests with `npx vitest [optional/path/to/test/file]`. Running without a path runs all tests.
- Run the web app locally with `npx wrangler dev`. Apply database migrations with `npx wrangler d1 migrations apply`.
- **Gate rule:** do not start Tasks 4.0 to 6.0 until Task 1.0 ends with a written "go" decision in `prototype/README.md`.
- **Two-layout rule:** wherever a sub-task says "design both layouts", finish the desktop and mobile designs before writing code for either, and finish both layouts before marking the sub-task done.
- **Never charge for failed work.** Any code that spends credits must be safe to retry without double-charging.
- Values marked "(proposed)" in the PRD can change after Task 1.0's cost and quality results.
- **UI rule:** build the interface with shadcn/ui (design spec Sections 4.4 and 4.5). Use a shadcn/ui component for every standard control. Build a custom component only where the design spec lists one as custom.
- **Name rule:** the product is Clipverti (clipverti.com). Do not use the old working name "Vertical Studio" anywhere. Read the domain and addresses from configuration.
- Do not add a YouTube link import field anywhere in version 1 (PRD Req 57).
- Processing must never start for a project that has no recorded upload confirmation (PRD Req 61).

## Tasks

- [x] 1.0 Prove clip quality and measure costs (PRD Sections 7.6 and 9; gate before heavy build)
  - Original evidence/decision checklist complete with owner approval; outcome **iterate on clip selection**, not a passing quality result or written go. Tasks 4.0–6.0 remain gated until a later approved go decision.
  - [x] 1.1 Collect about 10 real long videos (30 to 90 minutes) with different speakers, background noise, and file formats. Keep a list noting who owns each video and that you have the right to use it.
  - [x] 1.2 Decide which language the processing code uses. TypeScript runs the app and orchestration, but speech and vision models usually run best in Python on GPU providers. Record the decision and why in `prototype/README.md`.
  - [x] 1.3 Write `prototype/stages/transcribe.ts` to produce a transcript with word-level timestamps and speaker labels. Run it on all videos and save the results.
  - [x] 1.4 Write `prototype/stages/analyze.ts` to detect shot changes, silence, and faces. Save the results next to each transcript.
  - [x] 1.5 Write `prototype/stages/select-clips.ts`: send the transcript and analysis to the LLM (Groq is the preferred provider) and ask for 20 to 90 second candidates as JSON with start, end, hook line, and rank. Validate the JSON and retry once if it is malformed.
  - [x] 1.6 Write `prototype/stages/snap-cuts.ts` so clip start and end move to the nearest sentence end, word boundary, and shot change. Add `snap-cuts.test.ts` with cases where a clip would otherwise cut mid-word.
  - [x] 1.7 Write `prototype/stages/reframe.ts`: follow the main face with a smooth vertical crop, and fall back to a blurred-background layout when no face is found.
  - [x] 1.8 Write `prototype/stages/render.ts` to cut each clip frame-accurately with FFmpeg (re-encode, do not copy the stream) at 9:16.
  - [x] 1.9 Run `prototype/run.ts` on all videos. For each, ask an editor to choose their top five moments without seeing the app's picks, then compare in `prototype/eval/picks-comparison.md`. Record what share of the app's clips the editor would keep. Target at least 60% (proposed).
  - [x] 1.10 Record cost per stage (transcription minutes, GPU seconds, render seconds) for every video in `prototype/costs/cost-log.csv`. Compare at least two transcription options and two GPU providers, including cold-start time.
    - Owner approved completion on 2026-11-23 with the documented limitations in `prototype/costs/task-1.10-review.md` and the already approved second-provider deferral. Task 1.11 must explicitly model sampled extrapolations and unknown production costs; this approval does not establish a production margin or go decision.
    - Owner update: defer the second GPU-provider comparison; proceed with measured Modal costs using existing credits. Keep the comparison as follow-up work and disclose the limitation in the pricing/gate evidence.
    - 2026-11-23 checkpoint: all nine hosted analyses verified, $0.06877241 reported Modal analysis app usage; three saved Deepgram request costs verified, $0.663 total. Five private recovery JSON copies match local receipts and temporary source staging is empty. Full-job costing gaps remain in `prototype/costs/task-1.10-evidence-status.md`; no completion or pricing approval is inferred.
    - Startup measurement subsequently approved/completed: first/warm readiness 4.708153/0.717683 seconds on the same initialized worker; reported usage $0.00069897 under its $0.10 ceiling; no live trial containers. `prototype/costs/modal-startup-results.md` retains scope and evidence.
    - Reconciliation complete for saved reports: $0.11441057 Modal and $0.67167 Deepgram known usage subsets, with experiments/failures retained and duplicate rows rejected. These are not complete production costs. `prototype/costs/task-1.10-review.md` presents deliverable coverage, limitations and proposed acceptance for owner approval; no additional spending or Task 1.11 work is authorized by this checkpoint.
  - [x] 1.11 Calculate cost per source minute and set draft pack prices and a free-trial allowance that give at least 60% gross margin on the lowest pack (proposed). Record them in `prototype/README.md`.
    - Owner selected the safer $19/60-minute entry and approved completion on 2026-11-23. Active packs: $19/60, $35/180, $65/360. Budget $0.035/source minute; separate $0.15 trial; unchanged five-minute/three-moment/seven-day trial planning policy. Conditional first-purchase margins 70.42%, 68.29%, 69.54% at 10% conversion; 62.53%, 64.00%, 67.23% at 5%, with base costs. Heavy stress still fails. See `prototype/costs/draft-pricing-approved.md`, active v3 settings/report and README. No launch, checkout activation, go decision or production-cost proof is inferred.
    - Historical revision before approval: the $15/60-minute alternative and its assumptions remain in `prototype/costs/draft-pricing-v2.md`. Owner's subsequent $19 selection above is the active entry price; the earlier $15 and $45 proposals are superseded.
  - [x] 1.12 Re-check OpusClip's pricing page for new pay-as-you-go or no-watermark packs (PRD Open Question 13), and note what you find.
    - Owner approved completion on 2026-11-23. Public recheck: on-demand top-ups advertised in subscription context; Starter $15/month, 150 credits, clean exports. Standalone non-expiring prepaid terms and exact top-up pricing/expiry are not established; feature introduction date is unknown. See `prototype/costs/opusclip-pricing-recheck-2026-11-23.md` and README. No purchase, price change or gate decision inferred.
  - [x] 1.13 Write the gate decision in `prototype/README.md`: go, iterate on clip selection, or stop. Include the evidence from 1.9 and 1.11.
    - Owner approved **iterate on clip selection** and completion on 2026-11-23. Original 33/90 Keep (36.67%) misses 60%; 35 guided amendments remain separate. Approved $19/$35/$65 economics are conditional and heavy scenarios fail. README, `prototype/eval/task-1.13-gate-review.md` and reconciled evidence snapshot retain technical coverage gaps, sampling/provider limits, competitor pressure and a bounded iteration/retest plan. This completes the original Task 1.0 evidence checklist, not the product-quality or heavy-build go gate. No external request/spend is authorised by this approval.

- [ ] 2.0 Set up the foundation: Cloudflare project, accounts, database, and the two responsive app shells (Req 1–4, 58, 60)
  - [x] 2.1 Create the pnpm monorepo with `apps/web`, `services/orchestrator`, `services/processing`, and `packages/shared`. Turn on strict TypeScript, linting, formatting, and Vitest.
    - Owner approved completion on 2026-12-08. Four-package workspace, strict TypeScript, Biome lint/format and Vitest configuration verified; frozen offline reinstall passes. See docs/task-2.1-review.md and verification.json. Product screens and product tests belong to later tasks; no deployed app is claimed.
  - [x] 2.2 Create the web app and deploy it to Cloudflare with `wrangler`. Set up preview and production environments and store secrets securely. Add clipverti.com to Cloudflare (DNS), connect it to the production environment as a custom domain, and make sure HTTPS works. Keep preview environments on a separate address. Apply the layout chosen in PRD Open Question 16 (landing page and app on one address or two), and put the app address, email sender, and contact addresses in `lib/config.ts`.
    - Owner approved completion on 2026-12-08. Preview and production deployed separately; app.clipverti.com HTTPS health GET 200/no-store and POST 405 verified. Same validated build, strict checks and 20 tests pass. See docs/task-2.2-review.md and docs/deployments/task-2.2/. Root 404 is expected until product screens are implemented; no product UI or email-delivery claim.
  - [x] 2.3 Create the D1 database. In `migrations/0001_init.sql`, add tables for User, Project, Clip, Job, CreditLedger, and ConsentRecord as described in PRD Section 7.4. Write `src/db/client.ts`.
    - Owner approved completion. Separate preview/production D1 databases and local schema migrated; six required tables, typed client, ledger/ownership constraints verified. Strict checks and 21 tests pass with required subprocess permission. See docs/task-2.3-review.md. DB bindings are configured for the next reviewed app deployment; no database endpoint is exposed.
  - [x] 2.4 Create the R2 bucket and set its CORS rules so the browser can upload directly with signed URLs.
    - Owner approved completion. Separate private preview/production R2 buckets created; exact-origin CORS read back and matched to saved policies, public access disabled and no custom domains. See docs/task-2.4-review.md and verification.json. MEDIA bindings are configured for the next reviewed app deployment; uploader/signing endpoints remain later tasks.
  - [x] 2.5 Choose a transactional email provider. Verify clipverti.com as the sending domain (SPF, DKIM, and DMARC records) and send login codes from the configured clipverti.com address. Build `otp.ts`, `session.ts`, and the login page for email code or magic link sign-in (Req 1). Rate-limit login attempts.
    - Owner explicitly approved completion. Resend sender DNS verified; email-code sign-in/session/logout and server-side rate limits deployed preview-first to app.clipverti.com/login. Strict checks/35 tests, six browser variants, 45 hosted preview checks and 11 production no-send checks pass. Two approved real test emails total. Separate environment secrets provisioned; temporary staging removed. See docs/task-2.5/completion-review.md and completion-verification.json. Shared UI prerequisites do not complete Tasks 2.9–2.10.
  - [x] 2.6 (Should) Add Google sign-in as a second option (Req 2).
    - Owner approved completion on 2026-12-10. Google sign-in/session/logout deployed and verified live in preview and production;87 tests, strict checks/build, six UI variants and16 hosted checks per environment pass. Explicit existing-email linking covered by access/concurrency and UI tests. Google remains External/Testing; public OAuth publishing outstanding. See docs/task-2.6/completion-review.md and completion-verification.json.
  - [x] 2.7 Write `authorize.ts` so every database read and write is scoped to the signed-in user. Add tests proving user A cannot read or change user B's projects, clips, or files (Req 3).
    - Owner approved completion on 2026-12-10. Session-derived runtime/database-bound principal, owner-and-active-session SQL predicates, Origin-checked writes and project/file namespace guard implemented.23 new authorization tests/110 total tests, strict checks and Workers build pass. Local verification only; future data/media routes must use the boundary. See docs/task-2.7/completion-review.md and completion-verification.json.
  - [x] 2.8 Build account deletion in `api/account/route.ts` that removes all database rows and all R2 objects for the user (Req 4). Test it.
    - Owner approved completion on 2026-12-10. Account/media deletion deployed preview-first with durable scheduled cleanup and approved separate confirmation retention. 125 tests, strict checks/build, browser/native validation and hosted preview deletion pass; production sign-in/settings/logout checks pass without production account deletion. See docs/task-2.8/implementation-review.md and verification.json.
  - [x] 2.9 Confirm the visual direction (design spec decision D1). Run `npx shadcn@latest init` in `apps/web` (Radix base, Tailwind CSS v4, no `tailwind.config.js`). Create `tokens.css` with semantic tokens for both the light and dark themes, under the variable names shadcn/ui expects (design spec Sections 3 and 3.1.1), and wire it into `globals.css`. Add the `success` and `warning` tokens. Self-host the fonts (Inter through `next/font`) and use lucide-react for icons. Check the token pairs for contrast, applying the fixes in design spec Section 3.2.
    - Owner approved completion on 2026-12-10. Option B confirmed; existing Radix/shadcn/Tailwind4 foundation retained, theme/status mappings and light input contrast corrected.38 contrast pairs, stylesheet compilation, self-hosted font assets and four Playwright token variants pass. See docs/task-2.9/completion-review.md and verification.json.
  - [x] 2.10 Add the base components with the shadcn/ui CLI: button, input, label, checkbox, switch, badge, card, dialog, alert-dialog, drawer, sheet, dropdown-menu, avatar, radio-group, toggle-group, slider, select, form, input-otp, progress, carousel, resizable, sonner, alert, skeleton, tooltip, scroll-area, table, separator. Edit the copied files only to apply tokens and shapes (design spec Section 4.4): fully rounded buttons and badges, and the `switch-off` token on the switch. Build `theme.ts` and `ThemeToggle.tsx` (Light, Dark, System) so the app follows the device setting by default, remembers the choice, and never flashes the wrong theme on load (Req 64). Build the custom components the design spec lists (step indicator, checkbox card, dropzone shell) from these primitives. Check every component in both themes, and check focus trap and Escape on dialog, alert-dialog, and drawer.
    - Owner approved completion on 2026-12-11. All29required primitives plusToggle, shared theme controls and custom foundations implemented.135tests/strict checks,44contrast pairs,4component variants,6native app variants and4first-paint regressions pass. Local verification only; see docs/task-2.10/completion-review.md and verification.json.
  - [x] 2.11 Design the app shell on both devices at the same time: the desktop top navigation bar from the reference, and a mobile bottom tab bar. The reference hides navigation on small screens, so the mobile version needs a new design. Include the Clipverti wordmark and app icon: the reference logo uses the old working name and must be replaced. Review both before building.
    - Owner conditionally approved on2026-12-11; condition fulfilled by breaking the upright into three stacked segments. Desktop/mobile shells, account/theme access and identity designed in both themes; layout/touch/safe-area checks pass. See docs/task-2.11/design-proposal.md, identity-board.png and design-review-status.json.
  - [x] 2.12 Build `DesktopShell`, `MobileShell`, and `ResponsiveShell`. Respect notches and home indicators on mobile, and keep touch targets large.
    - Owner approved completion on 2026-12-11. Reusable desktop/mobile shells, three-segment mark, safe-area/action spacing and account/theme/sign-out controls implemented.147 tests, strict checks,24 browser variants and Cloudflare build pass. Local verification only; physical devices remain2.17. See docs/task-2.12/completion-review.md and verification.json.
  - [x] 2.13 Add `manifest.webmanifest` (name and short name "Clipverti", with the theme and background colours taken from the tokens), the Clipverti app icons (including a maskable icon), and `sw.ts` so the app installs and opens full-screen (Req 58). Build the `InstallPrompt` with iPhone-specific Add to Home Screen guidance.
    - Owner approved completion on 2026-12-11. Manifest/icons, optional install/iPhone guidance, strict public-only offline cache and non-disruptive update handling implemented.170 tests, strict checks, native lifecycle and four first-paint cases pass; final Cloudflare build passes. Local verification only; physical devices remain2.17. See docs/task-2.13/completion-review.md and verification.json.
  - [x] 2.14 Put all interface text in `en.ts` and read it through a translation helper, so more languages can be added later.
    - Owner approved completion on2026-12-11. Current app-owned copy and accessibility labels use typed catalog helpers;79-file audit,170 tests, strict checks/build and desktop/phone both-theme checks pass. Framework error/404 replacements remain2.18. See docs/task-2.14/completion-review.md and verification.json.
  - [x] 2.15 Add an accessibility baseline: colour contrast in both themes, keyboard navigation on desktop, labels for screen readers.
    - Owner approved completion on2026-12-11.170 tests/strict checks/build pass;52 token pairs,246 rendered text samples,28 keyboard focus measurements and native/shell keyboard/label matrices pass. Physical devices remain2.17. See docs/task-2.15/completion-review.md and verification.json.
  - [x] 2.16 Set up CI to run lint, type check, and tests on every push, and to deploy a preview.
    - Owner approved completion on2026-12-11. Workflow45afcef runs push/PR checks and main-only preview deployment with a scoped90day token. Hosted run48826037538 passed170 tests/audits/build/deployment/nine GETs; production unchanged. See docs/task-2.16/completion-review.md and hosted-run.json.
  - [ ] 2.17 Test the shells on a real iPhone, a real Android phone, and a laptop, in both light and dark. Fix layout problems before moving on.
    - 2026-12-11: Guided Android and Firefox laptop checks passed; reported navbar/focus issues corrected and accepted. Owner explicitly deferred real iPhone testing “for now,” permitting progression to 2.18. Task remains unchecked until deferred coverage is resolved; no iPhone compatibility claim. Evidence: docs/task-2.17/physical-results.json.
  - [x] 2.18 Before starting Task 3.0, design the screens that have no reference yet, using shadcn/ui components and the design spec's component map (login, processing progress, project list, credits and buy a pack including the not-enough-credits state, account, empty and error states) for desktop and mobile in light and dark, following the design spec. Review them before building.
    - Owner approved designs on 2026-12-11. Fourteen states in desktop/mobile and both themes, reusing approved login/account designs. All 56 render checks pass after approved harness recovery; no production services connected. See docs/task-2.18/design-proposal.md and design-review-status.json. Task 2.17 remains unchecked for owner-deferred iPhone coverage.

- [ ] 3.0 Build upload, projects, and platform selection (Req 5–15)
  - [x] 3.1 Design the upload and platform screens on desktop and mobile at the same time, and review both before building. The desktop version exists in the design reference; design the mobile version and decide whether upload and platform selection share one screen on mobile.
    - Owner approved on 2026-12-11: combined desktop layout and separate upload/check then platforms/rights steps on mobile, closed project-specific Advanced and recovery states. 52 screen renders plus four interaction/overlay cases pass in both themes. See docs/task-3.1/design-proposal.md and design-review-status.json. Production upload implementation follows in 3.2–3.8.
  - [x] 3.2 Build `api/uploads/route.ts` to start a multipart upload to R2 and return short-lived signed URLs for each part. Reject requests that claim a file over the size limit (5 GB, proposed).
    - Owner approved local implementation on 2026-12-12. 221 tests/strict checks, copy audit and native build pass. Separately approved preview activation now passes one32-byte synthetic direct-part/CORS trial and verified cleanup; temporary helper/token removed, preview signing configured, production unchanged. Large-file resumability/probing remains3.3–3.6; production rollout still separate. See docs/task-3.2/verification.json.
  - [x] 3.3 Build `resumable.ts`: split the file into chunks, retry failed chunks with backoff, remember progress, and resume after a dropped connection or page reload (Req 6, 7). Add tests for interrupted uploads.
    - Owner approved completion on 2026-12-12. 252 tests/strict checks, 31 upload tests, desktop/phone intercepted reload checks, copy audit and final local Worker build pass. Persists acknowledged chunks, verifies reselected files, isolates owners and respects retry cooldowns. Core returns uploaded parts; picker integration, server completion and media probing follow in 3.4–3.6. See docs/task-3.3/verification.json.
  - [x] 3.4 Build `UploadDropzone.tsx` (desktop drag-and-drop) and `UploadPicker.tsx` (mobile gallery and file picker). Keep the screen awake during mobile upload where possible and show a "keep this page open" reminder (Req 5, 9).
    - Owner approved completion on2026-12-12.273tests/strict checks, copy audit, desktop/phone both-theme flows, keyboard/wake-fallback cases and final tracked-PTY Worker build pass. Components and scoped cancellation implemented; full customer workspace mounting follows3.5–3.6. See docs/task-3.4/verification.json.
  - [x] 3.5 Build `probe.ts` to check each finished upload is real video, within the size and duration limits (90 minutes, proposed). Show plain messages that say what to do next (Req 8).
    - Owner approved local implementation on2026-12-12.299tests/strict checks,96-file copy audit and tracked-PTY Worker build pass. Actual native synthetic-media inspection, signed service boundary and owned-object validation verified. Hosted service activation and connection to multipart completion/Project creation remain3.6; no live provider trial claimed. See docs/task-3.5/verification.json.
  - [x] 3.6 Create a Project when an upload completes. Build the project list, the project detail page, and `api/projects/route.ts`. Projects must open on any device with the same state (Req 10, 11).
    - Owner approved local implementation completion on2026-12-12.332tests/25files and strict checks exit0, four desktop/phone×theme flows with28screens,112-file copy audit, accessibility token audit and final local Worker build pass. Saved state, idempotent completion, owner isolation and deletion/check coordination verified. Hosted migrations/probe-service activation/deployment remain separate; see docs/task-3.6/verification.json and rollout-checklist.md.
  - [x] 3.7 Write `platforms.ts` with presets for TikTok, Instagram Reels, Facebook, YouTube Shorts, X, and LinkedIn. Confirm each platform's current rules first (PRD Open Question 9). Add `platforms.test.ts` to check every field is present. Write a short note on how to update presets every quarter (Req 13).
    - Owner approved completion on2026-12-12. All six source-scoped presets, required-field/schema validation, editorial caption/post-copy defaults and quarterly guide implemented.349tests/26files,17newpreset cases,strict checks and copy audit pass. Next review2027-03-12UTC; see docs/task-3.7/verification.json and quarterly-update.md. No hosted activation or deployment.
  - [x] 3.8 Build `PlatformPicker.tsx` for both layouts as checkbox cards made from the shadcn/ui `Checkbox` and `Label`. Do not copy the reference's switch styling, which renders a stray knob. Use automatic defaults and put clip length and clip count in a closed Advanced drawer or sheet. Show lengths and ratios from the preset configuration (Req 12, 14, 15).
    - Owner approved local implementation completion on2026-12-12. Project-specific choices and automatic/custom Advanced persist with owned ready-source/revision guards.378tests/28files, four both-theme desktop/phone flows with24screens,117-file copy audit,52contrast pairs and final local Worker build pass. Hosted migration0007/activation remains separate; see docs/task-3.8/verification.json.
  - [x] 3.9 Show the number of credits the job will use before it starts (Req 47 preparation).
  - [ ] 3.10 Confirm that no YouTube link input exists anywhere (Req 57).
  - [ ] 3.11 Build `UploadConfirmation.tsx` and `consent/record.ts`. Before processing starts, show the rights confirmation (wording kept in `en.ts`) and require the user to confirm it by ticking a checkbox that starts unticked. Keep the Generate button disabled until it is ticked. Record the user, time, project, and wording version in ConsentRecord. Enforce on the server that no job can start without a recorded confirmation, and add tests for that (Req 61).
  - [ ] 3.12 (Should) Build `captions/srt.ts` and an optional caption-file row under the dropzone, as in the design reference. Validate size, UTF-8 encoding, and timestamps, and fall back to normal transcription with a plain message if the file cannot be used. Add tests for malformed files (Req 62).
  - [ ] 3.13 Run the manual test: upload a large file on a phone over a slow connection and on a laptop, switch the connection off midway, and check it resumes. Also check the confirmation appears on both layouts and that processing cannot be started without it.

- [ ] 4.0 Build the processing pipeline and job orchestration (Req 16–26, 52)
  - [ ] 4.1 Add job and stage states to the database (queued, running, retrying, done, failed) and idempotency keys so a retried stage never repeats its effects. Refuse to create a job for a project with no recorded upload confirmation (Req 61).
  - [ ] 4.2 Open an account with the chosen GPU provider (from 1.10). Build the container image with FFmpeg and the models. Secure the calls between the provider and Cloudflare with signed requests.
  - [ ] 4.3 Build `clip-workflow.ts` with Cloudflare Workflows and Queues to run the stages in order. Each stage retries on its own with backoff. Add tests for order, retries, and failure (Req 16).
  - [ ] 4.4 Ingest stage: create a low-resolution proxy and extract the audio, then store both in R2.
  - [ ] 4.5 Transcription stage: word-level timestamps and speaker labels for English, saved as JSON (Req 17). If the user supplied a caption file (Req 62), skip speech-to-text, use its text, and align it to the audio for word-level timings, still generating speaker labels.
  - [ ] 4.6 Analysis stage: shot changes, silence, and faces (Req 18).
  - [ ] 4.7 Clip selection stage: call the LLM with the transcript and analysis, validate the JSON against a schema, retry on malformed output (Req 19).
  - [ ] 4.8 Port `snap-cuts.ts` from the prototype with its tests (Req 20).
  - [ ] 4.9 Reframe stage: smooth crop that keeps the main speaker in frame, blurred-background fallback (Req 21). (Should) Add split-screen or active-speaker switching (Req 22).
  - [ ] 4.10 Caption stage: build word-level caption data and apply the platform preset's style (Req 33 data).
  - [ ] 4.11 Render stage: re-encode each clip frame-accurately, once per selected platform, and save to R2 (Req 23).
  - [ ] 4.12 Write `progress-messages.ts` and an endpoint (server-sent events or polling) that shows plain sentences such as "Finding the best moments…". Never show percentages or stage names (Req 24).
  - [ ] 4.13 Build `notify.ts` to tell the user when clips are ready: in-app, email, and push if allowed (Req 25).
  - [ ] 4.14 Failure handling: if a stage fails after its retries, show a clear message, mark the project retryable, and make sure no credits are charged (Req 26).
  - [ ] 4.15 Build `cost.ts` to record transcription minutes, GPU seconds, and render seconds for every job, and show them in the admin tool (Req 52).
  - [ ] 4.16 Run the whole pipeline on three of the prototype videos, compare the picks with the prototype's, and fix differences. Test a few jobs at once.

- [ ] 5.0 Build review, captions, audio, and export (Req 27–44)
  - [ ] 5.1 Design both review experiences at the same time: desktop (grid, timeline, inspector) and mobile (swipeable cards, bottom sheets). Review both before building.
  - [ ] 5.2 Build `api/clips/route.ts` to list clips and to save keep, remove, trim, caption, crop, and audio changes. Scope every call to the signed-in user.
  - [ ] 5.3 Build `reviewStore.ts`, the shared state for clips, selection, and edits that both layouts use.
  - [ ] 5.4 Build `DesktopReview.tsx` with the clip grid, timeline, inspector panel (shadcn/ui `Resizable` panels), multi-select, and keyboard shortcuts (Req 27, 28).
  - [ ] 5.5 Build `MobileReview.tsx` with swipeable full-screen clip cards (shadcn/ui `Carousel`) and bottom sheets (shadcn/ui `Drawer`) for trim, captions, and audio (Req 27, 29).
  - [ ] 5.6 Build `TrimControl.tsx` so start and end handles snap to word boundaries (Req 30).
  - [ ] 5.7 Build `retime.ts` and `CaptionEditor.tsx`: tap a word, type a correction, and keep the caption timing correct. Test edits at the start, middle, and end of a caption, and edits that change the word count (Req 34).
  - [ ] 5.8 Define how edits turn into new renders: show a quick client-side preview of captions and trims, then re-render only changed clips when the user taps Apply or Download. Make sure re-renders do not charge credits again.
  - [ ] 5.9 (Should) Add caption style choices, about three styles (Req 35). (Should) Add crop swap to move the frame to another speaker (Req 31).
  - [ ] 5.10 Choose a royalty-free music library and confirm its licence terms (PRD Open Question 7).
  - [ ] 5.11 Build `AudioPanel.tsx` (shadcn/ui `RadioGroup`) with Keep original (default), Replace with my audio (upload or record in the browser), Add music, and Mute. Build `ducking.ts` with tests so music lowers while someone speaks. Show the rights notice (Req 37–40).
  - [ ] 5.12 Show one preview per clip, with an opt-in for platform-specific edits (Req 32).
  - [ ] 5.13 Build `api/export/route.ts` and `naming.ts` for single downloads and Download all, with predictable names (Req 41, 42).
  - [ ] 5.14 Build `webShare.ts` so mobile Save and Share open the device share sheet with the clip file, with a download fallback where it is not supported (Req 43). Test on real iPhones and Android phones.
  - [ ] 5.15 (Should) Suggest a title, description, and hashtags for each platform, with copy buttons (Req 44).
  - [ ] 5.16 (Should) With the user's permission, store caption corrections for improving transcription (Req 36).
  - [ ] 5.17 Run a usability test with five target users on both a phone and a laptop using the same task. Fix what slows them down.

- [ ] 6.0 Build credits, packs, payments, safety, and launch readiness (Req 45–51, 53–57)
  - [ ] 6.1 Choose the launch country and a merchant of record (Paddle, Lemon Squeezy, or Stripe with tax handling). Confirm fees, tax handling, and supported payment methods (PRD Open Question 4). Register clipverti.com with the provider, and complete any website or domain review it requires before checkout can go live.
  - [ ] 6.2 Build `ledger.ts` as an append-only ledger of purchases, spends, refunds, and trial credits, where the balance is always the sum of its entries. Add tests, including a test that retrying a charge never double-charges (Req 50).
  - [ ] 6.3 Define packs in `packs.ts` using the prices from Task 1.11 (one credit equals one source minute, proposed). Credits do not expire unless Open Question 5 changes this (Req 45, 48).
  - [ ] 6.4 Integrate hosted checkout. Build the billing webhook with signature verification that adds credits to the ledger exactly once (Req 46).
  - [ ] 6.5 Before a job starts, check or hold the credits it needs. Release or refund them if the job fails (Req 47, 26).
  - [ ] 6.6 Build `CreditBalance.tsx` for both layouts: balance, cost of the current job, and buy-a-pack. (Should) Enable Apple Pay and Google Pay at checkout (Req 51).
  - [ ] 6.7 Build the free trial: a small allowance, watermarked exports, and an expiry on downloads. Build `trial-limits.ts` to limit trials per email, device, and network, with tests (Req 49, 53).
  - [ ] 6.8 Build `retention.ts` to delete source videos 7 days after processing and clips after 30 days (proposed), and show the retention periods to users (Req 56).
  - [ ] 6.9 Build the admin tool: look up a user, see job costs, disable an account, and delete content on a valid takedown request. Protect it with separate admin access (Req 54).
  - [ ] 6.10 Write and publish, under the Clipverti name and the configured contact addresses, the Terms of Service (including that users must have rights to their uploads), Privacy Policy, Acceptable Use policy, and the takedown and repeat-infringer process. Send the open legal questions from PRD Section 9 to a lawyer first, including the upload confirmation wording and how long to keep consent records (Req 55, 61; Open Question 15).
  - [ ] 6.11 Do a security review: signed URL expiry, rate limits, file validation, secrets handling, security headers, and a dependency audit.
  - [ ] 6.12 Add logging, error alerts, and a simple cost-and-margin view built from the job cost records.
  - [ ] 6.13 Run a closed beta with 5 to 10 small business or marketer users on phone and laptop. Measure the PRD Section 8 metrics, especially clips kept, time to first clip, and whether they buy a second pack.
  - [ ] 6.14 Complete the launch checklist: presets re-verified, competitors re-checked, support email set up on clipverti.com (with the sending-domain records still valid), status page ready, backups confirmed, YouTube import still absent, no mention of "Vertical Studio" left in the app, emails, manifest, or legal pages, and every claim on every screen checked against the design spec's claims table and either verified or removed (Req 63).
