# Saved Worker export recovery and R2 inventory access

Prepared only; no correction or denied request has been retried.

Worker Content Read access now works. The custom domain maps to service verti-studio. Settings reference the RELEASES bucket verti-studio-releases and the PUBLISH_TOKEN secret. The settings API returns the secret name, not its value. Safe cutover will need secure provisioning of the original value or a coordinated rotation/update of its publisher; neither has occurred.

The initial download preview was truncated. An explicitly untruncated download is saved privately as worker-download-complete.json (96,343 characters). Read-only inspection finds two multipart parts: worker.js (40,284 bytes) and worker.js.map (55,710 bytes). The first local extraction validator incorrectly asserted a one-part export and stopped before writing modules; its subsequent syntax check could not find the uncreated module. The raw complete archive and settings remain intact.

Proposed local correction: apply the adjacent export-worker.py.snapshot to docs/migrations/clipverti-account/export-worker.py. It preserves both parts, rejects unsafe/duplicate names or unexpected parts, verifies JavaScript syntax without executing the Worker, validates source-map JSON, and records file sizes/hashes in a private directory. It reuses the complete saved archive, performs no network request, and refuses to overwrite differing existing module content. Run it once; stop/report any new failure. No prototype changes or dependency installs are needed.

Separately, R2 bucket details, object listing, CORS, custom domains and lifecycle reads return HTTP 403. The connection lacks R2 access. The [official R2 permission documentation](https://developers.cloudflare.com/r2/api/tokens/) identifies **Workers R2 Storage Read** for viewing bucket configuration and listing/reading objects through the Cloudflare REST API. Proposed next authorisation is read-only R2 inventory, preserving existing approved scopes. No R2 write permission, bucket creation, bulk object copy, deletion, deployment, registrar action or purchase is included. Exact bucket size/object count is still unknown; prepare the data-copy scope only after inventory.

dev-prompt.md Error Recovery requires “Wait for user input”, so the extraction correction and R2 reauthorisation are pending owner approval.
