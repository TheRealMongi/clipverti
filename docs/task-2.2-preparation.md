# Task 2.2 — local configuration prepared

Started 2026-12-08 after owner approval of Task 2.1. Task 2.2 remains incomplete. References: PRD §§7.1–7.3 and Open Question 16; dev-prompt.md workflow and design prerequisites. Tasks 2–3 are authorised alongside quality validation; Tasks 4–6 remain gated under the accepted ITERATE decision.

## Delivered and checked

`apps/web/src/lib/config.ts` validates explicit Workers-compatible environment input with Zod. It requires APP_ENV, APP_URL, PRODUCTION_APP_URL, EMAIL_FROM, SUPPORT_EMAIL, LEGAL_EMAIL and TAKEDOWN_EMAIL. It returns an immutable, normalised configuration without unrelated bindings. No Node globals or hard-coded Clipverti addresses are required.

Preview must use a different origin from production. Production must use the configured production origin. Hosted addresses require HTTPS; HTTP loopback is allowed for local development only. Paths, credentials, queries and fragments are rejected. Invalid configuration produces field names without echoing rejected values or secrets. EMAIL_FROM is a mailbox address; a future email provider can add the sender display name separately.

`config.test.ts` covers production/preview separation, local development, unsafe addresses, required settings and non-disclosure of unrelated or rejected values. Pinned Zod 4.1.12 matches the existing prototype validator version but is installed as a separate web dependency; lifecycle scripts disabled. Root lockfile updated; prototype environment unchanged.

`pnpm check` session 50142 exits 0: lint, format, all five strict TypeScript projects and **20 tests in one file** pass. These are configuration tests; no working product page, login, upload or deployed app is claimed. Task 2.1's earlier verification remains historical evidence of the approved workspace stage.

## Read-only account and documentation findings

Cloudflare connector authenticated successfully. Account list returns one accessible account, ID 7f5b0b8b0b9a6b6ff21ca2ef97a34476. Exact zone-name query for clipverti.com returns zero zones. This describes the connected account's visible inventory, not domain ownership or availability. No account subscription, zone, DNS record, Worker or secret was created or changed.

The Cloudflare documentation search returned no results for the framework query, so official web documentation supplied the fallback. Current Cloudflare [Next.js guidance](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/) recommends vinext for new applications and describes it as beta. The separate [OpenNext guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/) retains manual OpenNext configuration. The PRD/dev prompt default remains Next.js App Router via OpenNext; no adapter has been installed or alternate framework choice made in this preparation. Resolve and record compatibility before framework installation rather than blindly running the current generic scaffolder, which chooses vinext.

## Remaining steps and decisions

1. Owner approved PRD Open Question 16 on 2026-12-08: landing at clipverti.com and app at app.clipverti.com; support@, legal@ and takedown@clipverti.com are the intended contacts. Sender mailbox/provider remains a later explicit setting, with delivery verification under Task 2.5.
2. Select and pin compatible framework/deployment dependencies, preserving the strict workspace configuration. Complete Next.js and Workers-runtime local build checks before any deployment proposal.
3. Any visible page needs approved desktop and mobile designs before UI code, as dev-prompt.md requires. No placeholder product page has been built. App shells and upload/project designs retain their scheduled design reviews.
4. Prepare exact preview/production Worker, zone, DNS, secret and address changes as a concrete reviewable proposal; no new resource/spending authority follows from this preparation. Check existing DNS before any future nameserver migration so mail or other services are preserved.
5. Verify real preview/production separation and HTTPS only after the applicable domain and deployment steps. Task 2.2 completion then follows the usual owner approval step; it is not marked complete now.

Files changed this cycle: apps/web/src/lib/config.ts and config.test.ts, apps/web/package.json, pnpm-lock.yaml, this preparation document and working-plan/log status notes. No customer media or prototype selection behavior changed.

## Runtime preparation checkpoint — 2026-12-08

Owner approved the split domain layout and three contact addresses. Next.js 16.5.1, React/React DOM 19.3.1, OpenNext Cloudflare 1.20.20 and Wrangler 4.171.1 are pinned from current public metadata; installed with scripts disabled. Installed adapter peer ranges accept the chosen Next.js and Wrangler versions. Added local/preview/production Wrangler configuration, technical runtime configuration route, Next/OpenNext configurations, TypeScript integration and environment example. Intended EMAIL_FROM uses the approved support address; mailbox/sender delivery remains unverified until Task 2.5. No product screen or UI design has been implemented.

pnpm added exact-version minimumReleaseAgeExclude entries for ten Next.js packages and three Wrangler/runtime packages when these pins were explicitly installed; no broad version wildcard or global age-policy override was introduced. Public dependencies are separate from prototype processing. pnpm check session 93983 exits 0 (lint/format, strict TypeScript, 20 tests). It encountered the already known pnpm operation-lock sandbox warning before scripts; subsequent offline frozen-lockfile verification session 55379 exits 0 after validating all 505 lock entries.

First worker build session 75468 exits 1 because Next.js cannot parse the empty stdout from its TypeScript --showConfig child. No bundle/runtime or deployment success is claimed. Read-only diagnostic confirms that child exits 0 with empty stdout/stderr, while direct CLI and compiler API read valid configuration. Prepared one-setting compiler-API recovery, not applied: [proposal](recovery/task-2.2-typescript-api/proposal.md). Await owner approval before correction/retry under dev-prompt.md Error Recovery.

Public DNS already delegates clipverti.com to frida.ns.cloudflare.com and nikon.ns.cloudflare.com; MX query returned no answer. Existing connected account has workers.dev subdomain sandiledlmn but no visible domain zone. Owner confirmed the domain is in another account and will connect it. Preserve that existing DNS; do not create a duplicate zone or change nameservers. Current proposed preview address is configuration for the presently connected account and must be reconciled if deployment moves to the domain account. No live DNS, Worker or email settings have changed.

## Account clarification supersedes earlier account note

Owner clarified that clipverti.com is in the currently logged-in Cloudflare account. Rechecked connector identity: sandiledlmn@gmail.com, account 7f5b0b8b0b9a6b6ff21ca2ef97a34476. Unfiltered zone list returns four zones over one page, none named clipverti.com. This establishes connector visibility only; it does not contradict owner knowledge of the browser session or prove which account owns the domain. Browser inventory attempt failed because the browser access host is unavailable (no tabs available), so browser/account comparison could not be completed. No duplicate zone, token, permission change, DNS edit or deployment performed. Existing compiler-API recovery remains prepared and unapplied, pending explicit approval.

## Owner-directed account migration

Owner now requests moving the domain and related services to sandiledlmn@gmail.com. This supersedes the earlier assumption that merely reconnecting a source account would resolve the deployment destination. Destination account ID is confirmed; source account access is still required. Public RDAP identifies Cloudflare Registrar, so follow its inter-account registration process after exporting/recreating required configuration. See migrations/clipverti-account/plan.md and saved public/destination snapshots. No live changes performed; local build recovery remains unapplied.

## Current verified checkpoint — domain and local build complete

The owner narrowed migration to clipverti.com only. Registration and zone are now active in sandiledlmn@gmail.com's account; recursive and both authoritative nameservers verify the saved TXT. Old Worker/R2 services were excluded and not deleted. Migration evidence: migrations/clipverti-account/migration-completed.json.

Applied the prepared compiler-API setting under retry/proceed direction and the exact generated-folder exclusions under explicit owner approval. Preflight 90353 and post-build 89141 pass lint/format, strict TypeScript and 20/20 tests. The single bounded worker build retry (49384) exits 0. Next regenerated next-env.d.ts with its actual route-type imports; the final checks cover it. No app/product screen was introduced.

Wrangler initially hit a sandbox network-interface enumeration error; identical Node probes fail inside and succeed outside that boundary. Retried the same local-only runtime with required tool permission, 127.0.0.1 binding and remote bindings disabled. GET /api/health returns expected configuration-valid JSON, no-store and no powered-by header; POST returns 405. Temporary test runtime stopped cleanly with Ctrl-C. No hosted application runtime or customer data used.

Both actual environment configurations validate, and preview/production deployment dry-runs exit 0 without uploads: 4,466.70 KiB uncompressed / 933.63 KiB gzip, 33 scanned entries (19 files and 14 directories). Source/build/asset hashes and receipts saved in task-2.2-local-verification.json. Destination Workers plan independently checked in signed-in dashboard: Free $0 Current plan. A non-blocking bundler warning occurred in transformed Zod output; no generated/vendor code edited.

Next concrete step is the separately reviewable task-2.2-deployment-proposal.md: deploy preview first, verify hosted readiness, then attach the production app custom domain only if preview passes. Live deployment is not yet authorised or performed. Task 2.2 remains unchecked; product UI designs, other foundation tasks and heavy-build gate retain their prerequisites.
