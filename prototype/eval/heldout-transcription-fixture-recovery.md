# Held-out transcription guard — fixture-only recovery

Latest status: **owner approved the fixture-only correction and offline retry; verification passed**. The resulting test file exactly matches its proposed hash. Strict TypeScript and all sixteen affected guard/Deepgram/review tests pass. Production validation and fee limits were unchanged. Exact source/audio/request/scope/implementation and frozen-pick hashes were rechecked; no execution directory or upload/spend authority exists. See the [concrete upload proposal](heldout-02-transcription-proposal.md). The original proposal below is retained as recovery history, not a pending fixture approval request.

Status: **awaiting owner input before applying the correction/retrying**. No provider call, upload or spend occurred. The owner’s five ranked independent picks and no-exposure confirmation have been frozen separately and are unaffected.

The new `heldout-transcription.ts` prepares an exact audio/source/request/tariff scope and requires both detached owner upload/spend authority and five frozen unexposed picks before delegating to the existing one-attempt Deepgram client. Scope preparation does not grant execution authority. Reservations remain held after uncertainty; altered source, audio, approval or tariff references are rejected.

Strict TypeScript passes. The test run passed nine tests (including the existing Deepgram tests) and failed three new guard tests before they reached their intended checks. The test fixture passes the preparation summary into a strict `{path, sha256}` reference parser. Its extra `audioBytes`, `referenceUSD`, `proposedCeilingUSD` and `executionAuthorized` fields are correctly rejected. The first guard test also rejects too early to prove its intended wrong-approval assertion.

The [prepared fixture-only patch](iteration-03/transcription-recovery/fixture-correction.patch), bound by [current/proposed hashes](iteration-03/transcription-recovery/proposal.json), separates the summary from its exact scope reference, reads summary-only assertions from the summary, and makes the wrong-approval test assert the `scopeSha256` failure specifically. It changes **no production validation or fee limit**. After approval, apply it and rerun strict TypeScript plus the guard/Deepgram/review tests. Preserve any further failure rather than claiming verification.

The actual episode-8 scope can be prepared offline with the correct reference shape, but the new execution guard is **not verified for use yet**. No execution approval is created by this recovery proposal. A later one-attempt audio-upload request, with its exact scope and ceiling, remains a separate owner decision.

The requested [dev-prompt.md](../../dev-prompt.md#-error-recovery) says **“Wait for user input”** after an error and recovery proposal. Approval is requested solely for this fixture correction and offline verification retry.
