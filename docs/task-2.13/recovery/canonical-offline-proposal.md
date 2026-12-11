# Task 2.13 — use Cloudflare’s canonical offline URL

Native account/metadata/icon/header checks passed six variants. Registration/storage-denied and standalone cases passed. The subsequent native lifecycle check stalled on an unbounded serviceWorker.ready promise and was safely ended by closing only its owned localhost fixture context.

Actual product integration issue confirmed with local GETs:
- /offline.html returns307 Location:/offline.
- /offline returns200 text/html with public revalidation headers.

Cloudflare’s default HTML handling deliberately canonicalizes file.html to /file: https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/ . Our shell install fetch uses redirect:error and rejects redirects. The static fixture had served /offline.html directly, hiding the native mismatch. The strict no-redirect guard must stay.

Prepared canonical-offline.patch:
1. Change only the worker's public offline URL constant to /offline. Keep generating the physical public/offline.html asset.
2. Generate its header rule for /offline.
3. Update the unit fixture MIME lookup to identify the offline asset by its constant, plus a regression proving redirected shell installation fails without caching the redirected page.
4. Make the test-only static server reproduce Cloudflare’s canonical307 and direct200 behaviour.

Prepared browser runners use /offline, retain all private/API/media/cache limits, and replace the unbounded native readiness wait with an explicit30s activated-state check. Registration calls get15s deadlines. Native follow-up covers actual canonical HTTP delivery, activation/fresh-client control, offline fallback/no private identity, reconnect and the real update notice. No forced activation, redirect following, route-wide configuration change or private caching is introduced.

Requested approval: apply this narrow source/test correction; run focused/full required checks; regenerate worker/offline assets; run the two changed compiled-worker cases; rebuild once (the worker URL changed); recreate the owned generated update fixture; finish native lifecycle and four first-paint checks. Preserve prior six install UI and six native layout/metadata passes whose UI/source is unchanged. Stop/report any further failure with its bounded stage evidence. Stop owned servers and remove only the temporary generated update asset afterwards.

No design/copy change, new dependency, real OS installation, production deployment, account/API mutation, push, external provider/upload/email/paid use. Task2.13 remains incomplete/unchecked until verification and owner completion approval. Full dev-prompt objective and Task1ITERATE/Tasks4–6gate remain.
