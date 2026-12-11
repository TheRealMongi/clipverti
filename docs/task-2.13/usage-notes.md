# Installability foundation

Run the normal app build (`pnpm --dir apps/web run build` or `build:worker`). It first runs scripts/build-pwa.mjs using the already-installed Vite toolchain. That script reads the semantic background tokens into palette.json, generates the public offline document and static asset headers, and bundles src/sw.ts to public/sw.js. There is no new dependency. The generated worker/offline HTML are excluded from Biome; their maintained TypeScript/build-script sources and meaningful tests remain checked.

The manifest is the typed App Router manifest.ts, served as /manifest.webmanifest. Name/short name Clipverti, root identity/scope, standalone display, and /login start URL use real existing routes and relative same-origin paths. Root metadata links standard192/512 icons, dedicated maskable512, Apple180 and16/32 favicons. No auth token/query data appears in the manifest. Manifest launch colours use the light background token; live browser chrome tracks the selected appearance. Actual operating-system launch/installation behaviour remains part of Task2.17 device checks.

PwaProvider lives inside the existing ThemeProvider. It registers the same-origin worker, handles single-use native install events, tracks actual installed/standalone state and waiting updates, and updates browser chrome colours without replacing the early no-flash theme script. InstallPrompt is rendered only in the active account view, after the existing account card. Auth/deletion/retention behaviour is unchanged. Native acceptance alone does not hide the offer as installed. Unsupported/manual/iPhone instructions use the existing shadcn Dialog or autoFocus Drawer; no OS installation or notification permission is automatic.

## Cache boundary

The physical generated file is public/offline.html, but the canonical request/cache URL is /offline. Cloudflare's default HTML handling returns307 for /offline.html and serves /offline directly. Do not restore the physical filename as the precache URL or loosen redirect:error. The regression test deliberately rejects a redirected shell.

Precache only the generic offline document and its listed public icons/brand asset. Runtime cache only whitelisted same-origin immutable _next/static JS/CSS/fonts without queries. Public fetches omit credentials/Authorization/arbitrary headers and reject redirects. Writes reject private/no-store, unexpected MIME, opaque/error/redirected responses and cookie/auth Vary. Limit64 entries/2MiB per cached response and pin the offline shell assets. Cache quota/denial preserves the online response. Activation deletes only obsolete Clipverti static caches; no forced activation or clients.claim.

Authenticated HTML/RSC, login/account data, APIs, signed URLs, media, uploads/downloads, non-GET and third-party requests are never added to this cache. Only known, query-free document navigations get the generic offline fallback on network failure. API/media failures stay failures. The offline screen contains no identity, balance, project list or media. It does not claim saved drafts, resumed uploads or offline processing. Add future document routes to the explicit navigation allowlist only when their real pages exist.

A waiting update leaves the active page and its work intact. The account notice asks the user to close all Clipverti tabs and reopen when ready; dismissal affects this mounted session. No push subscriptions, background sync or force-reload action is included.

## Verification and maintenance

Design sources and all approved recovery proposals/initial failed receipts are retained in this directory. export-icons.cjs deterministically renders the approved source vectors to PNG; it is a development export tool, not a runtime API. Keep maskable foreground within the guaranteed safe zone and preserve three upright segments.

Use check-worker-canonical.cjs and recovery/static-worker-server.mjs for compiled-worker tests. The static server now reproduces the host's307 canonicalization. Development/HMR pages are not the authority for a service-worker lifecycle test. Wait for activated state, open a fresh controlled client and await the fixture's own registration before injecting an artificial waiting update. All readiness/registration waits in the final native follow-up are bounded.

For native verification, create-native-update-fixture.py roots paths from its own location, checks the completed build, and writes only the owned generated _pwa-native-update.js. Run setup separately and check success before starting the local Worker. The temporary asset is removed after tests; it is not a shipped feature route. Run recovery/wait-native-ready.py before browser checks. Final native lifecycle observation uses check-native-snapshot.cjs; first-paint uses check-first-paint-visible.cjs. Direct lifecycle snapshots keep30s deadlines and record state changes. Browser contexts are isolated; account APIs are GET-only fixtures, not real account actions. Physical iPhone/Android installation and menu placement remain2.17. No deployment is included in Task2.13's local completion review.

When changing cached public assets later, ensure the generated worker revision changes before rollout and verify the waiting-update/cache migration path.
