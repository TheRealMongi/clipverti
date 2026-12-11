# Task 2.2 runtime foundation — deployment proposal

Prepared for owner approval. Local validation is complete; no live app deployment has occurred. Domain migration is separately verified complete. This proposal is for the app/API runtime foundation; login, upload, projects, product screens and the landing page remain later deliverables with their design/dependency gates.

## Exact destination and changes

Use only sandiledlmn@gmail.com's Cloudflare account **7f5b0b8b0b9a6b6ff21ca2ef97a34476**, explicitly pinned through CLOUDFLARE_ACCOUNT_ID for every deployment. Its Workers plans dashboard was checked: **Free / $0 / Current plan**. Do not upgrade or activate a paid service.

1. Deploy the saved validated build as **clipverti-web-preview**, environment preview, at **https://clipverti-web-preview.sandiledlmn.workers.dev**.
2. Verify hosted GET /api/health returns 200 with configuration valid and no-store, and POST is rejected. This checks the real hosted runtime; local tests do not establish hosted CPU/startup success. Stop on any error rather than upgrade, retry blindly or proceed to production.
3. Only after preview succeeds, deploy the same validated foundation as **clipverti-web-production**, environment production, and attach **app.clipverti.com** as its Worker custom domain. This creates Cloudflare-managed DNS/certificate configuration for that hostname.
4. Verify production HTTPS, certificate validation, readiness response and method rejection, correct configured origins and separation from preview. Preserve deployment/version IDs and receipts. Seek Task 2.2 completion approval only after its required live checks pass.

The apex clipverti.com verification TXT is retained and its landing-page host is not changed by these app-domain deployments. Old verti-studio resources remain excluded. No customer media, prototype outputs, private archives, provider keys, database, storage bucket or processing job is uploaded by this proposal. There are currently no application secrets required by this health/configuration-only foundation. Later secrets must use environment-specific Wrangler secret bindings, never committed configuration or NEXT_PUBLIC values.

## Reviewable evidence

- Preflight and final checks pass: lint/format, strict TypeScript, **20/20 tests**; sessions 90353 and 89141.
- One bounded worker build retry succeeds, session 49384. The prepared compiler-API option keeps strict type checking active; generated folders are excluded from Biome without weakening source rules.
- Local Worker verification: GET /api/health 200, expected JSON, no-store, no powered-by header; POST 405. Sandbox network-interface failure was diagnosed independently and local-only runtime succeeds outside that boundary. Temporary server stopped.
- Preview and production Wrangler dry-runs both exit 0, sessions 83385/50491; **no upload**. Each reports 4,466.70 KiB uncompressed / 933.63 KiB gzip and 33 scanned entries (19 files and 14 directories). Both actual environment bindings validate through loadAppConfig, with separate origins.
- Current [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) document a 64 MiB uncompressed bundle limit; the dry-run bundle is below it. This is not proof of hosted request CPU performance or completed deployment.
- Build emitted a non-fatal nullish-coalescing warning in transformed Zod output; authored source checks and actual local runtime pass. No generated/vendor code was edited to silence it.

Hash-bound source, compiled Worker, dry-run bundles and assets plus detailed runtime evidence: **task-2.2-local-verification.json**. Before deployment, verify these references and use the saved build. No unreviewed rebuild or dependency change is needed.

## Commands and authority boundary

From apps/web, use the installed pinned CLI with the destination account explicitly set:

```sh
CLOUDFLARE_ACCOUNT_ID=7f5b0b8b0b9a6b6ff21ca2ef97a34476 pnpm exec opennextjs-cloudflare deploy --env preview
CLOUDFLARE_ACCOUNT_ID=7f5b0b8b0b9a6b6ff21ca2ef97a34476 pnpm exec opennextjs-cloudflare deploy --env production
```

Wrangler must authenticate to that destination account; any required sign-in is part of the approved deployment workflow, with no credentials pasted into chat. No new broad API key, permissions beyond the required deployment access, paid plan, media upload, pipeline inference, quality retest or launch is authorised merely by this prepared document. Existing ITERATE gate and Tasks 4–6 restriction remain in place. If authentication, hosted limits, DNS or certificate validation fails, preserve the failure and stop under dev-prompt.md recovery instructions.

Task 2.2 remains unchecked until deployment/verification and separate completion approval. Product UI must still have approved desktop and mobile designs before its code is built.
