# Hosted preview verification client recovery

Preview deployment succeeded under the approved Free-plan scope: clipverti-web-preview, version c055da69-7f6f-4b8d-a3eb-1eaa4f16d349, startup 114 ms. Receipt: docs/deployments/task-2.2/preview-deployment.json. Production has not been deployed.

The first hosted GET returned HTTP 403 / Cloudflare 1010 before application readiness could be verified. Preserved the complete response in preview-hosted-verification.json; no POST or production request followed. The request used Python urllib's default user agent.

Cloudflare's [workers.dev guidance](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) and [error 1010 documentation](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1010/) document rejection of that client signature and recommend a descriptive application User-Agent. The client need not claim to be a browser. This matches the observed error; hosted app success is still unverified until the corrected check runs.

Exact verification-only change: add this request header for the same approved GET/POST health checks:

```text
User-Agent: Clipverti-Deployment-Check/0.1 (+https://clipverti.com)
```

Prepared script: probe.py.snapshot, to install as docs/deployments/task-2.2/probe.py. It retains default certificate verification, exact HTTPS-origin checks, GET 200 with expected JSON/no-store/no powered-by header, and POST 405. No automatic retry. Save a new identified-client receipt without overwriting the failed response.

After approval, run one corrected preview verification. If it passes, continue the already-approved same-build production deployment and run the equivalent production checks. If any check fails, stop and preserve its evidence. No rebuild, dependency change, media, new paid usage, security-rule change, Browser Integrity Check disabling, browser impersonation or account permission expansion is included.

dev-prompt.md Error Recovery requires “Wait for user input”; the script has not been applied or run, and production remains blocked pending that input.
