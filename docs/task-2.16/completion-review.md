# Task 2.16 — ready for owner approval

GitHub Actions now checks every push, pull request and manual run. Lint, formatting, strict workspace types, tests, copy placement and semantic contrast run without deployment credentials. Only a main push/manual run can deploy the existing preview Worker after checks succeed. Production is not automated.

The workflow uses immutable official action commits, Node24.19.0/pnpm12.23.0, a frozen lockfile, disabled install scripts, read-only repository permissions and non-persisted checkout credentials. Preview deployments are serialized and gated by GitHub's `preview` environment, independently restricted to branchmain with no allowed tags. The dedicated Cloudflare token is exposed only to the deploy step after the build.

Owner approved creating and storing the reviewed90day token. Current Cloudflare UI allowed an individual-Worker scope, so only `clipverti-web-preview` received `Individual Workers Editor`; no account-wide or production permission was needed. Secret value was transferred privately into encrypted environment secret`CLOUDFLARE_API_TOKEN`, never saved to chat/repository files, and temporary transfer memory was cleared. Metadata-only receipt and exact resource payload are retained. Rotate/replace this credential before expiry2027-03-11T21:59:59Z to keep automation working.

## Verified hosted result

[First run48826037538](https://github.com/TheRealMongi/clipverti/actions/runs/48826037538), implementation commit45afcef5be6778f3a00685593a376569b19d710b, completed successfully in1m53s:

- Checks job:28s;14 test files/170 tests pass, plus lint/format/types and both audits. Fresh locked dependency installation succeeded with lifecycle scripts disabled.
- Preview job:1m17s; fresh Worker build39s, deployment13s, then the bounded nine-GET check passed in3s. This verifies that the narrow token actually supports deployment; no permission broadening or personal OAuth export was used.
- New preview version`1cc33bb0-1925-4770-899d-8479303a1528` is active at100%. Source-worker revision remains692c8c7892d60fdc. Post-deploy checks compare exact generated service-worker bytes and verify health, login, manifest, generic offline page, icons and unauthorized session/account rejection.
- Read-only production deployment inspection confirms version`d9ed0866-dfab-4f36-bb24-0b3072a4b473` remains active at100%, unchanged from the approved Task2.15 rollout.

The successful hosted run is stronger evidence than the local YAML/contract check alone. The PR trigger and credential exclusion are verified structurally; no disposable PR/fork or destructive account test was created. Standard ubuntu-24.04 runners were used with no billing/tier changes. No migration, media/model upload, API processing, test email, real account mutation or production deployment occurred in this task. No new app UI/layout was introduced.

Cold CI build logged missing fallback font metrics for the existing Google Sans provider font; the build completed successfully without changing approved font configuration. No recovery/retry was needed for the hosted run.

## Files and receipts

Shipped workflow:`.github/workflows/ci.yml`. Documentation/evidence:`README.md`, `implementation-plan.md`, `action-pins.json`, `workflow-contract-check.json`, `check-output.txt`, `copy-audit-output.txt`, `contrast-audit-output.txt`, `cloudflare-token-proposal.json`, `credential-setup.json`, `hosted-run.json`, preview/production deployment lists, `deployment-verification.json`, `verification.json` and `files.json`. Append-only log/working-plan updates retain earlier connection/review-limit issues and their resolution. Full exact paths/hashes are inventoried in files.json.

Workflow/credential setup is published in45afcef; final run receipts and this review are local pending owner completion approval. Task2.16 stays unchecked under dev-prompt stepE. Next is2.17: real iPhone, Android and laptop checks in both themes. Existing simulations do not certify those physical devices. Full original run-dev-prompt objective, Task1ITERATE and Tasks4–6 gate remain unchanged.
