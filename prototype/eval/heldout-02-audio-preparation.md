# Episode 8 — local audio prepared, not submitted

Prepared the active independent source, The Mentalist S01E08 (`HELDOUT-02`), using the existing timeline-preserving audio extractor. No source video was copied or uploaded. The source file hash was checked before and after local preparation, and the active-source reference remained unchanged.

The lossless mono 16 kHz PCM contains **40,465,408 samples**. The 48 kbit/s mono Opus copy decodes completely to **the exact same 40,465,408 samples**, or **2,529.088 seconds**. No time or sample count was clamped. The compressed file is **15,046,088 bytes**, compared with the 1,804,674,310-byte video. Its mono track avoids submitting the original six audio channels as separate transcription inputs.

[Preparation receipt](../outputs/heldout-audio/HELDOUT-02-f52089374b7927619589b9c909e8892f17333ae12a796f3458f79628f57a4343/preparation.json) has SHA-256 `cabe747b81f03f9bc29c17f81eaaada61ed6dd020e76ad8f3d47a6e96accde71`. The PCM, Opus, source-record, implementation and import-request hashes were checked independently, and the prepared request passes the existing Deepgram import schema. This is preparation, not a transcription result or submission authority.

## Proposed later transcription scope

The concrete future request would upload **only the compressed audio**, once, for English Nova-3 transcription with word timing, punctuation, utterances and speaker diarization. No video, model-selection call or hosted analysis is included. A saved response would be reused; an uncertain or failed request would stop for inspection rather than automatic paid retries. The current source and artifact hashes must be verified again before execution.

The [draft budget reference](iteration-03/heldout-02/draft-deepgram-budget-reference.json) records public documentation checked on 2026-12-03. It conservatively sums the currently visible general [pricing table](https://deepgram.com/pricing) rates for Nova-3 Monolingual ($0.0048/minute) and speaker diarization ($0.0020/minute): approximately **$0.29** for this mono audio. This is a planning reference, not an account-specific pre-recorded quote or invoice; batch/account pricing may differ. A **$0.50, one-attempt** ceiling is drafted, not approved. No purchase, upload or spend is authorised by this document.

[Official diarization documentation](https://developers.deepgram.com/docs/diarization) confirms that `diarize_model` enables the feature directly; `latest` currently selects batch v2. The prepared options do not also set the deprecated `diarize` flag. Exact options and returned model provenance must remain in the trial evidence.

Four provisional blind editor picks are now collected; pick 5, final ranking and exposure confirmation remain pending. Complete and freeze the blind picks before generating app suggestions. Any provider submission still needs concrete owner authority; the current work made **zero provider requests** and generated no transcript or suggestions.
