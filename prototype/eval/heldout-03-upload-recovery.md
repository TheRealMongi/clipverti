# HELDOUT-03 upload timeout — local transport recovery proposed

Owner authorised exactly one 19.3MB compressed-audio upload to Deepgram, up to $0.50 of existing credits. Saved detached approval binds scope SHA `c9811c3c9f304a607ac7eaae63dddec5b90e15271899ac266f56bf18051d0d0d`. No video upload, purchase, upgrade or automatic retry was authorised.

## Terminal outcome and diagnosis

Session 3821 exited 1. The saved attempt is `failed_needs_review`, with 393,216 of 19,253,350 bytes read into the upload stream (not proof all were received by Deepgram), client elapsed 600.120804 seconds, and no captured client HTTP status/request ID. No response JSON, normalized transcript or suggestions were produced. The exclusive claim and original one-attempt reservation remain intact; they have not been cleared or reused.

Two read-only curl checks, with the credential passed privately on stdin, returned HTTP 200: project metadata and request logs. They uploaded no audio. The request-log query covers the attempt time window and returns one listen request with exact matching model/language/diarization options, server-created 2026-12-04T00:01:27.240606Z and completed 00:01:42.251585Z with HTTP **408**. Request ID `01a23e5b-18c8-77bb-80be-1ec3db04e204`. Association is by unique time window/options, not client-ID or audio-hash proof. No processing duration or USD amount is reported. Null billing is not a zero-charge assertion; keep the reservation held.

The uploader awaits `Promise.all([response, upload])` before saving any status/body. An early server error can therefore remain unsaved while the unfinished upload stalls, explaining why the client did not surface this recorded server result promptly. Why the transfer initially stalled is not established. A successful small curl GET demonstrates reachability and credential acceptance, not that a large curl upload will necessarily succeed.

Evidence: `iteration-03/heldout-03/transcription-scope/upload-recovery/failure-audit.json`, private request-log response and allowlisted summary; separate uncertain-cost record `prototype/costs/iteration-03-heldout-03-transcription-attempt-1.json`. Canonical and collection blind-pick hashes were reverified unchanged.

## Concrete next step — local implementation/testing only

[Prepared recovery plan](iteration-03/heldout-03/transcription-scope/upload-recovery/recovery-proposal.json): add a curl audio transport with the same fixed Deepgram endpoint/options and same audio hash, private authentication header on stdin, no retries/redirects, bounded connection/overall timeouts, durable HTTP status/body capture including early errors, and input/hash/idempotency checks. Test exact request construction, no credential in process arguments, early-error preservation, uncertain/partial failures, no duplicate upload and saved-response reuse. No provider call is part of this local phase.

Stopped under dev-prompt.md Error Recovery; wait for owner input before implementing/testing the recovery. After local validation, prepare a distinct exact execution scope and explicit combined budget accounting, retaining the first uncertain reservation. Another audio attempt requires separate approval; the original single-attempt authority does not cover it. Do not infer zero prior cost or silently reset a reservation. No second audio upload has occurred. Gate remains ITERATE.

## Local implementation authorised; parser correction pending

Owner approved implementing and locally testing the recovery, without a second upload. Archived exact request/execution implementation bytes and tests in `upload-recovery/implementation-before/`. Added `deepgram-curl.ts` with private stdin authentication, fixed endpoint/options, bounded curl flags, immediate header/body files, request/response fingerprints, exclusive attempt claims and saved-response reuse. Added explicit transport routing to the request boundary and strict held-out scope; a curl scope has a different approval identity and references the transport implementation. Default native path remains available; it is not silently substituted under an old approval.

Strict TypeScript session 92801 passes. Serial local tests session 95218: 14 pass / 5 fail out of 19, all failures in the new curl tests. No real audio upload or account call was made during this local phase. Header parsing works, but upload-byte metadata remains null. The initial claim of doubled regex escapes and a broken fixture delimiter was incorrect: numeric source inspection and the saved literal-match diagnostic confirm both escapes are correct. No regex/delimiter correction was applied.

Stopped. The earlier claim that a parser proposal and snapshots had been created was also incorrect; preparation assertions failed before those files were written. Isolated spawnSync diagnostics timed out without stdout and do not establish a parser defect. Separate asynchronous synthetic-child checks returned empty stdout for process.stdout.write, both with immediate and natural exit; fs.writeSync returned exactly `200 300000 0.02`. The underlying runtime cause remains unestablished.

Prepared the actual fixture-only correction in `upload-recovery/parser-recovery/fixture-recovery-proposal.json`, with exact before/proposed snapshots and diff: use fs.writeSync for synthetic stderr/stdout before process.exit. Production code, regex and delimiter remain unchanged. This is prepared, not applied. After owner approval, apply the exact fixture hash and rerun TypeScript and the four relevant test files serially. Another audio upload remains separately unauthorised; first failed scope/reservation and frozen picks remain intact. Recovery is not complete until validation passes.

## Approved fixture correction and successful local validation

Owner approved: “apply it and rerun validation”. Applied only the prepared fixture output change, matching SHA `7ea5e2089b1430569864856381b9c0249996d5e5a319360282c08d7cece07c74`. Production parser and transport remain unchanged by this correction. TypeScript session 77712 exits 0; subsequent serial Vitest session 77851 exits 0 with all 19 tests across four files passing. Tests cover request/auth construction, early HTTP error capture, uncertain-attempt preservation, response reuse, changed identities and concurrent claims, plus held-out transport approval binding. Evidence and current implementation hashes: `upload-recovery/parser-recovery/fixture-recovery-validation.json`.

Local recovery validation is complete. Canonical blind-pick hash is unchanged. No external request or second audio upload occurred. Successful synthetic tests do not establish that a real upload will succeed. Original failed submission/reservation remains held with unknown billing. A distinct real-upload scope and combined budget approval remain necessary before another audio submission; gate remains ITERATE.
