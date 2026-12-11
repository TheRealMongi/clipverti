# Episode 8 — one-attempt transcription proposal

Status: **owner approved; single audio upload and transcription completed and verified on 2026-12-03**. Owner message: “Approve one audio upload”. The detached approval is bound to the exact scope below; the earlier fixture-only approval remains separate.

The one attempt streamed all 15,046,088 bytes and returned HTTP 200 in 48.282 seconds. Saved output contains 5,335 words, zero unaligned words, zero missing speaker assignments and zero timing review issues. Offline reimport of the saved response produced identical normalized bytes without another request. Automated `complete` status does not establish transcription accuracy or named speaker identities. Actual billed cost remains unknown; neither the reference estimate nor the $0.50 ceiling is an invoice.

[Verification receipt](iteration-03/heldout-02/transcription-scope/execution-98286d4fd6df8f9fc7c1638903997ed2caf98f40a304265518507949fdea19b7/verification-518d8625650d3977ed6c73bb53ff7a55c47296b60f3dd7fb96cce72978234ef3.json) binds approval, attempt, response, normalized output and unchanged frozen picks. No second upload, video upload, analysis, selection or render was performed.

## Concrete action

Upload only the **15,046,088-byte mono compressed audio** from The Mentalist S01E08, “The Thin Red Line” (`HELDOUT-02`), to Deepgram for one English Nova-3 transcription with word timestamps, utterances, punctuation and speaker diarization. The video and lossless PCM are not uploaded. The audio is 2,529.088 seconds (42:09.088); complete decoding exactly matches the original source-timeline PCM sample count.

Requested ceiling: **US$0.50 of API usage**, **one attempt**. No credit purchase, provider switch, automatic retry, hosted analysis or Groq selection is included. The conservative public-rate reference is $0.286629974, based on the recorded general model/add-on rates; actual account/batch billing may differ. It is not an invoice or provider account-level spend control. The bounded duration, fixed options and one-attempt guard support the proposed scope.

## Bound evidence

- [Execution scope](iteration-03/heldout-02/transcription-scope/scope-65999ad954c7e0fbfbe91f916946864583e5f1d517fd7e3ea208e14929c18c8b.json), SHA-256 `98286d4fd6df8f9fc7c1638903997ed2caf98f40a304265518507949fdea19b7`.
- [Audio preparation](heldout-02-audio-preparation.md), with exact compressed-file, import-request and original source hashes.
- [Frozen independent editor picks](iteration-03/heldout-02/frozen-picks/HELDOUT-02-blind-7ece278dbcaf0ba50af821cf5161a800dfb8cf8300b30f0d37d3df4bb6c1542c.json), SHA-256 `814f3160edefd233b4b2070e0650785ed28853b1ce65144be591bc9419c21c86`. Owner explicitly confirmed no app suggestions were seen.
- [Current pricing/parameter reference](iteration-03/heldout-02/draft-deepgram-budget-reference.json), checked against [official pricing](https://deepgram.com/pricing) and [diarization documentation](https://developers.deepgram.com/docs/diarization) on 2026-12-03.

## Verification and execution conditions

Strict TypeScript and **16 affected tests pass**. The guard refuses a wrong approval hash, exposed/incorrect-source blind picks, changed audio, understated tariff reservation and a second submission after uncertainty. Existing Deepgram saved-response/import tests and review tests also pass. The previously failed fixture now supplies an exact path/sha256 reference; production validation was not loosened.

Before upload, the runner verified detached authority bound to the scope above, the frozen blind picks, all source/audio/request/implementation hashes and the reference-rate allowance, including the physical source. Existing saved raw responses can be imported without a new paid call. An uncertain/failed attempt keeps its reservation and requires inspection before any new submission. The exact owner approval and one-attempt reservation remain saved with the execution evidence.

The private credential is present and matches the existing client's format; its value was not displayed. Account validity and credit balance have not been verified. No key creation, account change or purchase is included. If credentials, provider acceptance or output validation fail, stop with the saved evidence instead of silently retrying.

A successful transcription may still require timestamp/speaker review. It is not a clip-selection result, a quality-gate pass or an authorisation for later analysis/selection spending. Original benchmark and development-survivor review results remain separate and unchanged.
