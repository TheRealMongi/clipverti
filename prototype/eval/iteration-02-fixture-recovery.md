# Sentence-aware iteration — offline fixture correction proposal

Latest status (2026-11-23): **owner approved the fixture correction and retry; verification succeeded**. Strict TypeScript and all **77** sentence-selection, existing-selection and snapping tests pass. After applying the prepared schema correction, the final test endpoint was moved from exactly 50 seconds to 50.5 seconds so it actually intersects the word ending at 51 seconds. This corrects the test setup; production snapping remains unchanged. The original proposal below is retained as historical evidence. See [verification receipt](iteration-02/fixture-correction-verification.json) and [offline preparation](iteration-02-preparation.md). No live request or charge occurred.

Status: **awaiting owner input before correction/retry**. No live request, upload, render or charge occurred. No task is marked complete.

The new local implementation is `stages/selection-sentences.ts`. It prepares punctuation-aware rows with explicit clipped-edge flags, bounded full-word windows, context-preserving candidate snapping, retained rejection records and actual-passage ranking messages. Baseline and context-v2 implementation files were not modified. Strict TypeScript passed.

Verification stopped before any of the nine new tests reached the implementation. The shared synthetic fixture declares a 600-second transcript, but `transcriptSchema` requires at least 1,800 seconds. The observed error is `ZodError: durationSeconds — Too small: expected number to be >=1800`.

Inspection also found that the synthetic analysis needs the existing required runtime record and nonempty full-timeline face-sample coverage. Its `truncatedSamples` metric is not part of the strict analysis schema. These are test-fixture defects; production validation remains unchanged.

## Concrete correction

The [unapplied fixture patch](iteration-02/fixture-correction.patch) changes only `stages/selection-sentences.test.ts`:

- Use a 1,800-second synthetic source, matching segment, speaker, shot and available-video bounds, and thirty source minutes.
- Supply 3,600 empty face samples at the required two samples per second, with matching sample count and the required test runtime record.
- Remove the unsupported synthetic metric and update the final-window test expectation and final-word timing to the thirty-minute fixture.

[Proposal hashes](iteration-02/fixture-correction-proposal.json) bind the current implementation, current test and proposed corrected test. The patch has not been applied. After approval, apply it, rerun the nine new tests and strict type checking, then run the existing selection/snapping regressions. Inspect any remaining failure before claiming completion. Only after these pass should real-source offline request preparation proceed.

This correction submits no API request and does not reuse the completed pilot's remaining allowance. A changed live trial will still need concrete bounded scope and separate authority.

The owner's [development prompt](../../dev-prompt.md#-error-recovery), error-recovery steps 1–4, says to stop, explain the error, propose a solution and **“Wait for user input.”** This proposal follows that explicit instruction; approval is sought for the described offline fixture correction and verification retry.
