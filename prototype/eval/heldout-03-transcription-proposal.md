# HELDOUT-03 — prepared one-attempt Deepgram transcription

The owner’s five independent picks, reasons and ranking **3, 4, 2, 5, 1** are frozen with explicit no-app-suggestions confirmation. They stay local to evaluation and are not included in the transcription request or later selection prompts.

## Local timing recovery verified

Owner approved the exact timestamp-gap extractor correction, regression tests and local retry. All ten Python transcription tests pass. Session 31788 exits 0 with a new preparation namespace, retaining the original failed files. The corrected PCM and fully decoded Opus both contain **52,573,484 samples at 16kHz**, duration **3,285.84275 seconds**. This restores 534 samples at the measured source timestamp gap; it is 0.029ms from the inspected source duration, within the unchanged strict tolerance. No source modification, arbitrary tail padding or duration clamp occurred.

Audio preparation SHA `2ee1426699b38e1419ccca48916dda72753eb09b8eb4758a72b096ece6d13e63`. [Recovery verification](iteration-03/heldout-03/audio-recovery/verification.json) binds exact applied hashes, sample counts, unchanged frozen picks and all scope artifacts. Separate local timing record: `prototype/costs/iteration-03-heldout-03-local-audio.json`, with failed/initial-verification timing limits stated.

## Concrete external request — not yet authorised

- Upload **19,253,350 bytes (19.3 MB) of mono Opus audio only**, once, to Deepgram. No video upload.
- Nova-3 English, word timestamps, punctuation, utterances and `diarize_model=latest`; preserve returned model provenance.
- One attempt, proposed ceiling **$0.50** of existing credits; no purchase, upgrade or automatic paid retry.
- A saved response is reused. An uncertain/failed request stops for review rather than submitting again.
- Scope SHA **`c9811c3c9f304a607ac7eaae63dddec5b90e15271899ac266f56bf18051d0d0d`**, referenced by `iteration-03/heldout-03/transcription-scope/scope-ref.json`. It binds source, audio, import request, tariff and implementation hashes.

Official [Deepgram pricing](https://deepgram.com/pricing), checked 2026-12-04, lists $0.0048/minute for Nova-3 monolingual and $0.0020/minute for diarization in the general pay-as-you-go table. Conservative reference arithmetic for this mono audio is **$0.372395512**. This is not an account-specific pre-recorded quote or invoice; account pricing may differ. [Official diarization documentation](https://developers.deepgram.com/docs/diarization) says `diarize_model` directly enables diarization; the request does not also set the deprecated `diarize` flag.

Prepared with existing typed `prepareHeldoutTranscription`; independently verified all scope/PCM hashes, canonical blind-pick schema/source identity, exact PCM/Opus sample equality and strict duration tolerance. No processing implementation change beyond the approved extractor/test fix. **Zero provider requests**, no upload/spend approval and no transcription/app suggestions yet. Separate manifest-bound owner approval is required for this new external upload and capped usage. Gate remains ITERATE.

## Approved attempt failed; no retry performed

Owner approved the exact one-attempt audio upload / $0.50 ceiling. Saved scope-bound detached approval and executed session 3821. The attempt ended `failed_needs_review` after 600.120804 seconds with only 393,216 bytes read into its upload stream; no response or transcript was saved. Two read-only curl checks confirm the key is accepted and show one matching listen request with HTTP 408, returned roughly fifteen seconds after the provider received it. No processing duration or charge amount is reported. Original reservation remains held; no second upload.

[Upload recovery proposal](heldout-03-upload-recovery.md) records evidence, the uploader's delayed early-response handling, unknown initial transfer cause and a concrete local-only curl implementation/test plan. Under dev-prompt.md Error Recovery, owner input is required before recovery. A later audio retry needs a distinct exact scope and separate approval with combined budget accounting. Original frozen choices and ITERATE gate are unchanged.
