# Prepared small-payload startup measurement

Status: owner approved the $0.10 ceiling and the reviewed trial completed exit 0. First/warm readiness round trips are 4.708153/0.717683 seconds on the same initialized worker. Provider app usage is $0.00069897 at the saved snapshot, and the app is stopped with no live containers. See `modal-startup-results.md`, `modal-startup-results.json` and `modal-startup-billing-report.json`. Task 1.10 remains unchecked for the remaining cost reconciliation. The proposal below is retained as the approved historical plan, not an instruction to rerun it.

Historical startup lookup failed because Modal does not expose FunctionCallList through the API. Existing first/warm ASR client times include a 19 MB transfer and inference, so they cannot isolate readiness latency. Their receipt-bound measurements remain in `startup-existing-evidence.json`.

## Proposed execution

Run `python3 prototype/costs/modal-startup-benchmark.py` once after owner approval. It creates one ephemeral app, `clipverti-cost-startup-trial`, and makes exactly two readiness calls: first on a new worker, then immediately on the same initialized worker. It does not deploy an endpoint or run speech recognition. No video, audio, transcript, user credential or reviewed clip is added to the request. The image uses the same CUDA 12.4.1/Python 3.12/faster-whisper 1.2.1/CTranslate2 4.6.0 specification and pinned public medium.en model as the completed ASR trial. Existing model/image cache is expected to be reusable; SDK image preparation may transfer public model assets if needed.

The result records small-payload cold/warm request-to-readiness round trips, module import, model construction, runtime versions, container identity, call ordinal and raw receipt hashes. The warm result must reuse the same identity, initialization and runtime metadata. A round trip still includes network/scheduling; it is not relabelled as pure internal provider boot time. Model setup is measured on the server's monotonic clock. This trial closes the large-payload ambiguity without repeating transcription or changing accepted quality evidence.

## Proposed ceiling and bounds

Requested authorization: **up to $0.10 of existing Modal credits**, no purchase or top-up. This is a new GPU trial beyond the completed two-call ASR and full-source analysis runs.

- One A10, maximum one container; CPU reservation/limit 2 cores, memory reservation/limit 8 GiB.
- At most two calls; 90-second startup/body/client wait limits, zero configured input retries.
- A 180-second watchdog covers the probe sequence, including a blocked spawn. It requests stopping only this trial's exact app ID through the installed Modal CLI. Per-call failure cancels only this trial's call and terminates its container; the non-detached app context closes on exit.
- Thirty-second scale-down window; no warm pool. The watchdog stop command has its own 15-second timeout and records whether its request was accepted. Actual terminal container state must be checked afterward.
- A local 2 GiB address-space limit and 1 MiB hash reads protect the host. All four pinned model assets are verified before the exclusive attempt claim.
- The claim precedes app.run(), so replay cannot submit calls or build an image. Raw rejected responses and cancellation/deadline receipts remain saved; no automatic trial retry occurs.

[Modal's pricing page](https://modal.com/pricing), checked 2026-11-23, lists A10 at $0.000306/second, CPU at $0.0000131/core/second and RAM at $0.00000222/GiB/second. At the declared resource limits, that is $0.00034996/second. A 225-second allowance (180-second deadline, 30 seconds idle allowance and 15 seconds stop allowance) is approximately $0.078741. This is a resource-time estimate, not an invoice or account-level hard dollar cap; image preparation and provider stop/reporting delays are not proven by that calculation. Monitor the run and stop on unexpected build/startup behavior, then inspect billing before any retry. Normal readiness is expected to finish much sooner. No bill is invented from the estimate.

## Verification and evidence

Seven offline tests pass: same-worker warm identity; finite/consistent timings; preflight makes no app call; mixed archive/model manifest entries plus changed assets; exactly two calls and duplicate-claim rejection; cancellation on timeout without warm submission; watchdog targets only its own app. The real local `--check` verified all four pinned assets and reported zero cloud calls. Prepared script SHA-256: `d35a5a402d33153f93f158c4d956b94badc3ef80daf33882710c767ebd4100e4`.

Successful execution must produce `attempt.json`, `first.json`, `warm.json` and `verification.json` in private `prototype/outputs/costs/modal-startup-trial-v1`. Verify checksums, model/runtime provenance, same-worker reuse, both call statuses, no live trial containers and provider usage before accepting a measurement. Preserve any failure evidence and wait for owner input under dev-prompt.md Error Recovery before another trial.

This measures startup readiness only. Full-job costing, historical selection billing/abandoned experiments and the owner-deferred second GPU-provider comparison retain their separate limitations. It does not set prices, complete Task 1.10 or issue the Task 1.13 gate decision.
