# Task 2.16 — CI and preview deployment

Task2.15 owner-complete and requested publication/rollout verified. Full dev-prompt objective retained; Task1ITERATE/Tasks4–6gate unchanged. Task2.16 requires lint/types/tests on every push and preview deployment; use existing GitHub repository and Cloudflare preview Worker. No new UI design, production auto-deployment, media/model upload, database migration, test email or provider-spending authority.

Create GitHub Actions checks on push/PR/manual. Pinned official action commits, Node24.19.0 and packageManager pnpm12.23.0, frozen lockfile and ignored install scripts; read-only repository token and no persisted checkout credential. Checks include lint, format, strict workspace types,170 existing tests, copy and accessibility-token audits. No Cloudflare/Resend/Google credentials in checks.

Preview only on trusted main push/manual after successful checks, serialized preview deployment, environment `preview` restricted to main, isolated build then expose a dedicated preview-Worker-scoped Cloudflare API token only to the deploy command. Preserve remote runtime secrets/bindings, no database or media action. Reuse existing OpenNext build/deploy commands and bounded GET verification. Do not export the broad personal Wrangler OAuth credential into GitHub. Missing deploy credentials must fail clearly rather than create a false passing deployment.

Verify workflow syntax/contracts and source checks locally; activate and inspect an actual GitHub run plus preview health before claiming completion. Public repository verified via connected read-only GitHub tool. Connector cannot manage environment/secret settings, so use owner browser if available. Do not change billing/runner tier, broad branch protection or production configuration. Owner approval before Task2.16 checkbox completion.

Sources: GitHub secure-use and deployment-environment documentation consulted2026-12-11; immutable action manifests and release references in action-pins.json. Latest installed OpenNext deploy documentation consulted during preceding rollout. Preserve approved account7f5b0b8b0b9a6b6ff21ca2ef97a34476/preview address.

Observed current Cloudflare UI supports Specified Workers; prepared Individual Workers Editor for only clipverti-web-preview,90days. This replaces the initial account-wide assumption with a narrower reviewed resource scope, pending action-time credential creation/storage approval. GitHub main-only environment is saved.
