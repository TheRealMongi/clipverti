# Task 2.13 — isolate compiled-worker checks from the development fixture

The approved two-case retry stopped in its first case at page control after reload. The worker was activated and its public cache existed, but that page's controller was absent. The separate approved diagnostic had successfully obtained a controller after reload, so the behaviour is inconsistent. No root cause or product-code defect is established. Remaining offline/privacy/update assertions are still unverified.

Prepared test-only recovery:
- static-worker-server.mjs: a temporary HTTP server bound to127.0.0.1:8790, serving the exact generated sw.js, offline shell and icon assets. It has explicit private document/API/media fixtures and public credential-omission probes. No Vite/HMR/React code, production services or customer data.
- check-worker-static.proposed.cjs: waits for serviceWorker.ready, opens a fresh document client within the active scope and checks control there; retains all compiled-worker credential/cache/privacy/offline/theme/waiting-update assertions and adds signed-media failure coverage. No skipWaiting or clients.claim is added. Real UI update-notice behaviour remains covered separately by the six passed UI variants; the static runner tests actual worker lifecycle through browser APIs.

Requested approval: start that static fixture, apply/run this runner once across the original light/dark cases, then continue the final native app build and local metadata/account/install/offline checks if it passes. If the control check still fails, stop and preserve scope/controller/network evidence; do not keep retrying or relax the product policy. Stop owned servers/close isolated contexts at the end. No repeated unit/type/lint/UI matrix without a source change.

Application code/activation/cache policy unchanged. No real OS installation, deployment, production account/API action, push subscription, provider/upload/email/paid call.169 tests/types/lint/format and six UI passes retained. Task2.13 remains unchecked; full objective/quality gates preserved.
