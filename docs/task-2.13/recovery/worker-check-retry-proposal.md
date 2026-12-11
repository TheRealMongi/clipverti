# Task 2.13 — resume compiled-worker integration with precise readiness checkpoints

The approved diagnostic completed once. The worker was activated at the initial rendered checkpoint, correctly had no controller before first reload (no forced clients.claim), then controlled the page after reload. Scope and active/controller script were correct and the public static cache existed. All waits completed; the earlier timeout did not reproduce. No app/service-worker fix is indicated by this evidence.

Prepared test-only runner: check-worker-browser.proposed.cjs. It separates activation, post-reload page control and UI readiness checkpoints, uses the documented explicit wait options argument, reports controller URL on failure, and checks the fixture's actual PWA ready state instead of requiring a capability-dependent How to install label. Existing privacy, credential-omission, offline, safe-theme and waiting-update assertions remain unchanged; no threshold/cache policy/worker activation behaviour is relaxed.

Requested next action: apply the prepared test-only runner and retry the two local light/dark compiled-worker cases, then resume the already-approved final native build/verification if they pass. Preserve all169 tests/types/lint/format and six install UI passes. Any actual new failure will stop with its precise checkpoint.

No production/deploy/account mutation, real OS installation, push subscription, external provider/upload/email/paid call. Task2.13 stays incomplete until successful verification and owner completion approval; full goal/quality gates preserved.
