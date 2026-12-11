# Analysis batch interruption and recovery proposal

## Current status — 2026-11-23

Streamed recovery is complete. LOCAL-08 and the four-source sequential batch both exited 0. All nine hosted source analyses pass strict schema, full timeline/sampling, detector-setting and identity validation. The five private remote recovery JSON payloads match their local receipts, and temporary source staging is empty. Original attempts and the four earlier results remain preserved.

Reported analysis app usage is $0.06877241, below the original cumulative $1 ceiling. This supersedes the earlier preliminary amounts below; reporting can lag and the interrupted recovery still has no usage row. The largest uploader's observed peak was 800,452 KiB RSS (about 0.8 GB); the final job has no live containers. Results, audit/checkpoint hashes, billing rows, source/app mapping and limitations are in `modal-analysis-results.md`, `modal-analysis-final-audit.json`, `modal-analysis-remote-checkpoint.json` and `modal-analysis-billing-report.json`. Task 1.10 remains unchecked for the other costing gaps.

## Approval and execution checkpoints (historical)

Owner explicitly approved continuing the streamed recovery, including temporary private source staging within the existing cumulative $1 ceiling. Proceed with LOCAL-08 first, inspect memory and results, then continue the other four sources. The approval supersedes the pending-approval status below; execution results remain to be verified.

LOCAL-08 streamed trial completed exit 0 in app `ap-vmFdRVFwewGTY0ySXAke82`: native analysis 155.074463 seconds, CPU 482.64 seconds, client 706.046453 seconds. Full timeline schema, detector settings and source/transcript/worker identities pass. Local receipt SHA-256 `7544fb74b6c5924113bc7aca6cfd4e0625a6fb3ff9713337d023107464b83686`. Private remote JSON is saved and `/staging` is confirmed empty after source cleanup. Observed uploader peak RSS was approximately 655 MB; provider reports app usage $0.00820097. Together with the original analysis app, reported analysis usage is $0.03158481; no billing row for the earlier interrupted recovery is assumed zero. Five of nine results are now verified.

After that verification, started sequential remaining recovery (ADDED-06, LOCAL-10, LOCAL-11, ADDED-10), local session 67094. Each successful call is followed by the strict corpus artifact audit; a command failure exits the loop. ADDED-06 is uploading in app `ap-jHDauc4lRMQuenaBvcgAQW`; later sources have not yet started. No remaining-source result is inferred from launching the loop.

The owner-approved JSON-only recovery did not produce a result. App `ap-nGA42GlQNUcuqtcU9JDG1Z` is confirmed stopped, with zero containers; the private result volume is empty. Its LOCAL-08 attempt marker remains preserved. The local client reached approximately 4.9 GB resident memory while serializing the 518 MB source as a function argument, with heavy swapping. The assistant terminated that exact local uploader; subsequent available host memory recovered to approximately 6 GB. No further source processing has been started.

Prepared streamed recovery: send each of the same five unfinished videos via `Volume.batch_upload().put_file(Path, ...)`, then pass only its checksum-derived filename and small request metadata to the worker. File hashing reads 1 MB at a time; the local entry point enforces a 2 GiB address-space limit. This avoids whole-video Python byte arguments, though actual SDK transfer memory and performance still need a live check. Start with LOCAL-08 only and inspect memory before continuing the other four.

**Changed storage requiring approval:** stage one source at a time under `/staging/<sha256>.media` in the private `clipverti-cost-analysis-results` volume. Delete that staged file after the result is saved locally. An interruption can leave the private staged source until explicit recovery/cleanup; there is no automatic expiry. Result JSON remains persisted. No public media URL is created. The same analysis worker, accepted detector settings, five-source scope and original cumulative $1 existing-credit ceiling apply. No purchase or top-up is authorized.

New local attempts/results go to `prototype/outputs/costs/modal-analysis-streamed-recovery`; both earlier directories and four verified outputs remain intact. Exclusive attempt markers block a second submission; remote cached results are reused without recomputation. No automatic analysis retry is introduced. Modal's SDK may retry transfer requests internally.

Verification: five offline regression tests pass (bounded hashing, file-path upload, duplicate-attempt prevention, cached-result reuse, staging-path restriction); strict TypeScript checking passes including `costs/**/*.ts`. Artifact audit still verifies four completed sources and identifies five missing. The provider report currently shows $0.02338384 for the original analysis app and no row for the interrupted recovery; absence of a row is not proof of zero charges. Task 1.10 remains incomplete.

Await owner approval for this changed streamed recovery under `dev-prompt.md` Error Recovery steps 3–4. Previous approval covered temporary sources and persistent result JSON, so it is not treated as approval of persistent source staging.

## Earlier approved recovery (historical)

Owner approved this recovery. Started `modal run --detach prototype/costs/modal-analysis-benchmark.py --recovery` for the five unfinished sources, under the original cumulative$1 analysis ceiling. Completion and remote persistence were pending at that time.

App `ap-mezu8dxjAzrJ9aZqMYsyF4` is stopped. Provider logs explicitly state at2026-11-22 23:46:24+02:00: `Stopping app - local client disconnected. Use modal run --detach to keep apps running even if your local client disconnects.` No worker failure was established. Four completed outputs pass strict `analysisResultSchema`, source/transcript/duration/attempt identities and worker hash checks. Their immutable hashes are in `modal-analysis-checkpoint.json` and timings are added to cost-log.csv. LOCAL-08 has an attempt but no locally saved result; ADDED-06, LOCAL-10, LOCAL-11 and ADDED-10 have not been attempted.

Provider usage cost reported for the stopped app is$0.02338384. It is not allocated to individual source rows because the report supplies only an app total. The original$1 analysis ceiling remains cumulative across recovery.

Prepared recovery: `modal run --detach prototype/costs/modal-analysis-benchmark.py --recovery`. It selects only the five remaining inputs, checks all four accepted result hashes before continuing, and retains original attempt evidence in a separate directory. The same worker/model/runtime settings and resource limits remain. All remote results will be saved to a private Modal volume `clipverti-cost-analysis-results` and committed before returning to the local client. Only result JSON is persisted there; source media stays temporary. Cached results bind request and worker identities and are reused explicitly, not counted as new execution. The volume may incur storage usage; costs remain within the same approved ceiling.

Detach keeps the current remote app alive after local disconnect, but does not move the local submission loop into Modal. Persisted results allow retrieval after a disconnect; subsequent unsent videos still require resumption. No unattended complete-batch guarantee is claimed. Four-result checkpoint validation and revised script syntax pass; remote persistence behavior remains to be verified. No recovery run has started. Await owner input under dev-prompt.md Error Recovery before executing this changed recovery.
