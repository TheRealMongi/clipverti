# Task 2.13 — installable app foundation

Owner approved Task2.13 completion on2026-12-11. Implementation/local verification complete; Task2.13 is checked complete. Nothing was deployed and no real operating-system installation was performed.

Clipverti now has a typed manifest, standard/maskable/Apple/favicons, root install metadata and safe-area viewport settings. Account settings offer optional installation, browser-specific manual/iPhone guidance, useful error feedback and a quiet waiting-update notice. The existing account/deletion/retention controls remain intact. The app follows the selected appearance and keeps its early no-flash theme script.

The service worker caches only the public offline shell, listed icons/brand asset and eligible public static bundles/fonts. Public fetches omit credentials and reject redirects. Authenticated HTML/RSC, account/credit/project APIs, signed URLs, media and non-GET/third-party traffic are excluded. Offline navigation displays a generic reconnect page without private identity or media. Cache size is bounded and the fallback assets are pinned. Updates wait without taking over or reloading open work.

The native adapter exposed a real integration mismatch: Cloudflare canonicalizes /offline.html to /offline. The final worker precaches the canonical /offline200 response while keeping the redirect guard; the physical generated file remains offline.html. Regression tests preserve that guard, and the static fixture now reproduces the host’s redirect behaviour.

## Evidence

-170 tests pass in one full suite, including23 new PWA cases and the existing SQLite schema subprocess. Workspace strict types, lint and formatting pass. Seven style suggestions are informational; zero warnings/errors.
-6 install UI variants pass: desktop/simulated iPhone/Android, both themes;48px controls, Dialog/Drawer focus trap/Escape/return, single-use native events, pending/duplicate/dismissal/error/accepted-versus-installed states, update dismissal and installed signal.
-2 final compiled-worker light/dark cases pass: credential omission, private/query/API/media exclusions, public offline cache availability, safe fallback/theme/retry and real waiting-update lifecycle. Final revision f81ee8f6f1c8195c.
-6 native account/metadata variants pass at1440/390/320px in both themes. Manifest identity/start/scope/display, decoded192/512/maskable PNGs, Apple link, worker MIME/no-cache/root-scope headers, viewport-fit/zoom, selected chrome colours,48px action and no overflow verified. Account APIs were GET fixtures only, with zero mutations. Their UI/metadata source was unchanged by the later canonical-URL correction, so these completed cases were retained.
-2 native optional cases pass: denied registration/storage leaves manual guidance usable and device theme intact; standalone mode omits installation promotion. These unchanged UI cases were retained.
-Final native lifecycle passes on the corrected build: activated worker, fresh controlled document, canonical/offline200 and physical/offline.html307 delivery, actual offline fallback with no email, reconnect, actual update notice with active controller preserved and a waiting update. Direct lifecycle snapshots observe activation and waiting within the existing30s deadline; the earlier waitForFunction observation timeout was not treated as an app activation failure.
-4 native first-paint regressions pass with600ms-delayed Next scripts on visible owned pages: saved Dark/device Light, saved Light/device Dark, System/device Dark, and account saved Dark. Root class and body background are correct at first contentful paint.
-Final Cloudflare Worker build48211exit0. Original build68969 also passed before the canonical correction; final build supersedes it. Sources, generated assets, receipts and exact hashes are in files.json/verification.json.

Reviewed actual install, guidance, native account, native offline and real update-notice captures.24 approved static design captures are design evidence, not functional test counts. Maskable foreground conservative radius45.0243 is within the guaranteed51.2 root-SVG radius. Six PNG exports have their expected dimensions.

## Scope and limits

Physical iPhone/Android/laptop installation, browser menu placement, OS splash/chrome behaviour and full-screen device checks remain Task2.17. Notification delivery/subscriptions and background uploads are not implemented by this task. The manifest launches /login until real project routes exist. The shell foundation remains available for later feature-page composition; Task2.13 does not remount the existing account into incomplete feature routes or build checkout/processing. Task1 remains ITERATE; Tasks4–6 remain gated.

All browser contexts were isolated and closed. Owned Vite/static/native servers stopped. Only the owned generated _pwa-native-update.js was removed after testing. No production account, database, object, email, upload, provider, billing or deployment mutation occurred. No dependencies or versions changed.

## Application files

New maintained source:
- apps/web/src/app/manifest.ts — typed manifest.
- apps/web/src/components/pwa/PwaProvider.tsx — installation/registration/update state and browser chrome.
- apps/web/src/components/pwa/InstallPrompt.tsx — account card, shadcn instructions and update notice.
- apps/web/src/lib/pwa/install.ts and install.test.ts — capability/outcome/iPhone guards.
- apps/web/src/lib/pwa/worker.ts and worker.test.ts — explicit public cache/navigation policy, engine and regression tests.
- apps/web/src/sw.ts — browser-worker lifecycle/fetch entry with no forced takeover.
- apps/web/scripts/build-pwa.mjs — token-derived offline/palette/header generation and worker bundling.
- apps/web/public/brand/clipverti-maskable.svg and public/icons/*.png — approved icon exports.

Modified maintained source/config:
- apps/web/src/app/layout.tsx — manifest/icons/viewport/PwaProvider wiring; early theme script retained.
- apps/web/src/app/account/account.tsx — optional active-account-only install surface after existing controls.
- apps/web/src/app/globals.css and tokens.css — semantic PWA surfaces/sizing.
- apps/web/src/lib/i18n/en.ts — all new interface copy.
- apps/web/package.json — build:pwa and normal build integration, no dependency edits.
- biome.json — narrowly exclude generated public worker/offline HTML from source checks.

Generated artifacts: src/lib/pwa/palette.json; public/sw.js; public/offline.html; public/_headers; native build directories. PNG/vector exports are retained. docs/task-2.13 includes approved designs, runners, captures, recoveries, source/build/check receipts, usage-notes.md and the exact files.json inventory. tasks/living_log.md and prototype/eval/working-plan.md retain decisions and checkpoints.
