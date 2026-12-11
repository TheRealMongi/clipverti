# Task 2.13 — installability design and implementation proposal

Owner approved designs and diagnostic recovery on2026-12-11. Corrected root-coordinate safe-zone check passes. References: PRD58/59/60/64, design-spec4.5/5/6/10, owner-approved2.11identity and2.12shell. Both root Stitch references inform the existing Inter/blue/neutral language; no reference marketing claims are adopted. This task adds installability, not push-notification delivery or offline video processing.

## Customer experience

Offer installation in account settings as a quiet inline card, after the existing account controls. Do not interrupt login, uploads, edits or review with an automatic modal. Desktop uses its own roomy account layout; mobile keeps the compact header/four tabs and large controls. The install offer is absent when running standalone. A missing browser installation event never proves that the app is not installed.

On browsers exposing a valid native install event, show Install Clipverti with an Install button. Trigger the browser-owned dialog only on that click, once per captured event. While opening, label Opening installer… and prevent duplicate calls. Browser dismissal is neutral and returns to the account card with How to install; wait for a fresh event before offering native Install again. An accepted prompt does not itself justify claiming installation completed. Hide the offer only on the actual installed event or standalone mode. Installed detection outside standalone is best-effort.

On iPhone, show Add Clipverti to your Home Screen with Show me how. It opens a mobile Drawer with a short ordered guide: open in Safari; tap Share (open More first if needed); choose Add to Home Screen; if Open as Web App is shown, leave it on, then tap Add. Browser menu positions vary, so no arrow points at a supposed fixed browser control. Close/Got it dismisses the guide without claiming success. If another iPhone browser cannot expose the required action, the same guide explicitly directs the user to Safari.

Where native installation is unavailable, How to install opens manual instructions: look for Install app or Add to Home Screen in the browser menu; if there is no option, continue in the browser. Desktop instructions use a Dialog; mobile instructions use a Drawer. No app-store badge, download claim, notification permission or claim that installation is mandatory. Support is feature-detected; no broad promise of identical installation across browsers.

An install error says We couldn’t open installation. You can try your browser’s menu instead. Show instructions remains available. No raw browser exception text is shown. The regular browser workflow remains usable.

## Offline and updates

Offline navigation has a public, themed fallback: Clipverti brand, You’re offline, plain explanation that a connection is needed for sign-in/projects/uploads/processing, and Try again. It shows no cached email, balance, project names or media. The button retries the same-origin navigation after the user reconnects; it does not auto-reload working tabs or promise that a draft/upload was saved. Initial offline installation/first visit cannot be guaranteed before assets have been cached.

A waiting update produces an inline account notice: Update available. Close all Clipverti tabs and reopen when you’re ready. Dismiss hides the notice for that session. No forced reload, skipWaiting or takeover of a tab doing work. No update-success claim before the new worker activates. The notice is not an intrusive global toast over the action bar.

## Icons and appearance

Retain the approved C frame plus three stacked segments. Standard192/512PNG exports, a180px Apple touch icon, small favicon sizes and the vector source are planned. A dedicated opaque maskable export keeps the mark’s geometry but scales its foreground to 84% around the centre, safely inside the guaranteed circular zone; the blue fills the whole square. The icon board shows unmasked/round/squircle crops and small-size legibility. OS launch/chrome colours use the shared background tokens. One stable manifest identity/name/short name Clipverti; actual browser page chrome follows the resolved appearance without disrupting the existing early theme script.

## Implementation boundary after design approval

- Typed Next App Router manifest served as /manifest.webmanifest, standalone display, root scope/id, start_url /login (a real existing route, while the future project screen is unbuilt). Relative same-origin paths preserve preview/production separation and contain no auth/token query data.
- Root metadata links manifest/icons and uses viewport-fit=cover with safe-area CSS. Keep zoom available and preserve the current no-flash theme bootstrap.
- src/sw.ts compiled to a public same-origin /sw.js by a bounded local build step. Conservative explicit allowlist: public offline shell and its static CSS/font/icon assets; immutable same-origin /_next/static assets only with successful public responses from the controlled static-asset route (which must not set cookies). Cache writes respect private/no-store and exclude queries/redirects.
- Never cache authenticated HTML, RSC/flight payloads, account/project/credit APIs, auth pages/responses/callbacks, signed URLs, uploads/downloads or media. All non-GET and third-party traffic bypass the worker. Network failure for same-origin document navigation alone gets the public offline shell; API and media failures stay failures. Version only Clipverti’s own static cache; bound runtime asset entries, avoid deleting unrelated caches. No background upload/sync or push subscriptions.
- InstallPrompt composes the installed shadcn Card/Button/Alert/Dialog/Drawer. Drawer uses autoFocus; verify focus trap/Escape/return. All interface copy moves to en.ts. Mount the prompt below existing account controls without changing account deletion or auth behaviour. Local preview/examples remain outside shipped routes.
- Test install events used once, pending/dismissal/error/standalone states, optional storage failure, iPhone/manual guidance, worker cache isolation (especially private/no-store/query/API/media), version activation and offline navigation. Both themes/devices, strict checks and native build. Physical installation/browser menu checks remain2.17; no simulated test will be described as real-device certification.

These mockups make no application-code change, add no dependency, register no service worker, install no app and request no notification permission. Design approval would authorize the described local implementation and testing; deployment and external account/service mutations are not part of this review. Task2.13 stays incomplete until implementation and completion approval. Existing Task1ITERATE and Tasks4–6gate remain.

## Source notes

Browser install events are not universal and are single-use: [web.dev installation guidance](https://web.dev/learn/pwa/installation-prompt). Manifest integration: [Next.js PWA guide](https://nextjs.org/docs/app/guides/progressive-web-apps). iPhone wording was checked against [Apple’s user guide](https://support.apple.com/en-az/guide/iphone/iphea86e5236/26/ios/26) search excerpts; full-page retrieval was unavailable, so exact menu placement remains a real-device check. Icon safe-zone/opaque-background rules: [MDN app icons](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Define_app_icons). Cache/fallback lifecycle foundation: [MDN service workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers). These inform a narrower product-specific policy; example code that caches arbitrary responses or sends notifications is not adopted.
