# Task 2.13 — build-helper name correction

Owner approved all proposed PWA designs and the icon diagnostic correction. The corrected icon check passed (foreground bounding radius45.0243 against51.2 in root SVG units). The first service-worker/offline-shell build passed. A later focused Biome check formatted/organized13 files, then exited1 on `lint/suspicious/noShadowRestrictedNames`: the local HTML-escaping helper in apps/web/scripts/build-pwa.mjs is named escape, a browser global. Two template-literal suggestions are informational only.

Prepared patch: helper-rename.patch. Rename only that helper and its template interpolations to escapeHtml. No escaping behaviour, offline copy, UI, cache policy or dependency change. Preserve formatter results. After approval, apply the patch and resume focused checks, icon PNG exports, meaningful cache/install tests, strict checks, browser validation and native build. Static-cache size/pinning and credentials/private exclusions are implemented but remain unverified until those tests run. No deployment, real installation, notification subscription, account mutation, upload or paid/API call is included.

Task2.13 remains incomplete and unchecked. Full original goal and Task1ITERATE/Tasks4–6gate remain.
