# HELDOUT-03 audio timing recovery proposal

Your independent picks are frozen in rank order **3, 4, 2, 5, 1**, with explicit confirmation that no app suggestions were seen. Canonical review-schema export is bound in `iteration-03/heldout-03/frozen-picks-ref.json`; all collection events and the original freeze remain preserved. No provider request or suggestion has occurred.

Local preparation session 56371 stopped at `Audio sample duration differs from the inspected source; no timing clamp is allowed.` Existing PCM/Opus files remain in their original preparation folder and will not be overwritten. Source duration is 3,285.842721 seconds; PCM has 52,572,950 samples at 16kHz, 3,285.809375 seconds: approximately 33.346ms short, or 534 fewer samples than the nearest source-duration count.

Read-only first-frame inspection shows 1,024 samples at 44.1kHz beginning at 0, ending near 0.023220 seconds; the next frame starts at 0.056599. The approximately 33.379ms internal timestamp gap explains the shorter sample stream within resampling precision. Final packets extend to the inspected source end. Evidence: `audio-recovery/diagnosis.json` and `first-audio-timestamps.json`.

The existing extractor uses `aresample=async=1:first_pts=0`. Installed FFmpeg help and [official resampler documentation](https://ffmpeg.org/ffmpeg-resampler.html#Resampler-Options) show the default hard gap-correction threshold is 0.1 seconds. Prepared **unapplied** correction sets `min_hard_comp=0.001`, preserving source-time gaps at millisecond precision. It does not append arbitrary silence to meet a duration, trim the source, stretch speech or loosen the strict preparation duration check. Silence would reflect the measured source timestamp gap itself.

Exact original/proposed extractor and regression-test snapshots, hashes and diffs are in `audio-recovery/proposal.json`. The regression covers continuous audio and a real 30ms timestamp gap in a tiny PCM fixture; the existing delayed-start case remains. After approval, apply exact hashes, run Python transcription tests, then rerun the existing local preparer. Its implementation hash creates a new output namespace, preserving failed evidence. Require the unchanged duration guard, complete Opus decode/sample equality, original source hash and frozen-pick identity. Stop on any new failure.

Owner approval is required under dev-prompt.md Error Recovery before applying or retrying. This recovery is entirely local and authorises no provider upload or spending. A separate bounded Deepgram proposal remains to be prepared after verified audio is available. Gate remains ITERATE.

## Approved recovery completed

Owner approved the exact fix, regression tests and local retry. Both applied hashes match the prepared proposal. All ten Python transcription tests pass (session 73895). Local preparation session 31788 exits 0 in a new extractor-hash namespace, preserving the earlier failed folder. PCM and fully decoded Opus both contain 52,573,484 samples; duration 3,285.84275 seconds differs from inspected source by only 0.029ms, satisfying the unchanged strict timing check. Source and frozen-pick identities remain unchanged. Recovery verification is saved in `audio-recovery/verification.json`.

Prepared a separate [one-attempt transcription proposal](heldout-03-transcription-proposal.md) for 19.3MB compressed audio, with a $0.50 proposed ceiling. No upload or spending was included in the recovery approval, and none has occurred. Request scope and all file hashes verify; external execution awaits separate approval.
