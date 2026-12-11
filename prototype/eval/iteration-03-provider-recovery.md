# Provider adapter — offline verification recovery proposal

Latest status: **owner approved the offline correction; verification passed**. Both corrected production files match the proposed hashes, and their prior bytes remain archived. Strict TypeScript and all **104 related tests pass**. The first retry hit five default five-second test timeouts; serial execution with a thirty-second test-only deadline passed all fifteen targeted tests, then all 104 regressions. No production timeout or safety guard changed. See [verified provider integration](iteration-03-provider-adapter.md). The original proposal below is historical, not an outstanding approval request. No live provider call or new-source processing occurred.

Status: **awaiting owner input before correction/retry**. Blind-pick collection can continue independently. No API call, upload or charge occurred, and no task is marked complete.

The new provider adapter reuses the existing request/receipt engine, bounded malformed-response repair and per-attempt reservation ledger. It requires a detached approval bound to its exact manifest before execution. The existing request engine received an opt-in `sectionMessages` input for source-bounded generation; the exact earlier engine bytes were archived first under `iteration-03/archives/`.

## Verification failure

- Type checking reports **TS1294**, because the new deferred-status class uses a constructor parameter property while the repository enables `erasableSyntaxOnly`.
- All six new adapter tests stop during construction with **“Prepared sentence-section identity differs.”** The adapter passes a manifest section object, including its `requestSha256` field, to a prompt builder that serializes the window. That adds metadata to the request body, so it no longer matches the prepared hash. No tests reached provider submission.
- Inspection found the orchestration likewise passes its `inputTokens` planning field with the window. The live request must use only canonical start/end values and must match the approved section-body hash exactly.

## Prepared correction

The [unapplied patch](iteration-03/provider-recovery/correction.patch) is bound by [current/proposed hashes](iteration-03/provider-recovery/proposal.json). Original affected bytes are preserved as snapshots alongside it.

1. Declare `retryAt` as an explicit class field and assign it in the constructor.
2. Rebuild prepared prompts with only `{start, end}`, excluding manifest hashes.
3. Have orchestration pass only `{start, end}`, keeping token counts in planning evidence.
4. Strictly validate execution window fields and check the actual request-body hash against the approved manifest section before execution.
5. Rerun strict TypeScript, the six provider-adapter tests and the related pipeline/helper/native/selection/snapping/budget regressions. Keep any further failures explicit; do not submit requests or claim live readiness.

The owner's [dev-prompt.md](../../dev-prompt.md#-error-recovery) requires stopping, explaining the error, proposing a correction and **“Wait for user input.”** Approval is requested for this concrete offline correction and verification retry only. It grants no model call, new source processing or spending authority. The original benchmark and completed development review remain unchanged.
