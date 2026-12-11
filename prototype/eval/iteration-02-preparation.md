# Sentence-aware selection — verified offline preparation

The owner-approved fixture correction is resolved. Strict TypeScript passes, and **77/77 tests** pass across new sentence selection, existing selection and snapping. The nine new tests cover sentence rows beyond fifteen seconds, clipped-edge flags, speaker streams, abbreviations, old-prompt preservation, adaptive token limits and word coverage, retained preflight failures, context preservation and actual-passage ranking.

## Prepared lecture inputs

The [current preparation](../outputs/selection/iteration-02-sentences/preparation-42895bf2c3d9038b09411b8a7889e590f5418f6d6ba5508fa8067475c9fe6e69.json) has SHA-256 `9ce5fd745dccbb5216a6bbbaf5cf7abc7beb9b3b45b7fb741b59927d931d9082`. It binds source references, permission evidence, implementation files, local tokenizer, eleven request bodies and the earlier section results. An earlier preparation in the same folder is retained; the current version above includes the final generator comment correction.

- Source: the existing exposed ADDED-10 lecture. All **4,777 words** are covered, without duplication inside any window or intersected word edges.
- Eleven sections preserve at least ninety seconds of overlap. Largest prepared input: **4,038 tokens**, below 4,800.
- Sentence-v3 rows retain original timings and explicitly mark clipped or unfinished sentence edges. They replace elapsed-time grouping only in this separate preparation; frozen baseline and context-v2 files remain unchanged.
- Context-preserving snapping runs before ranking-pool preparation. Rejections and overlapping candidates stay recorded. A pool below the target is reported as insufficient rather than padded.
- Rechecking the **33 historical section proposals** yields fourteen eligible and nineteen flagged candidates under these word/sentence checks. This is a historical superset recheck, not new generation, native-frame acceptance, an editorial Keep rate or a replacement for the original ten-candidate evaluation.

## Reproduce locally

From the repository root, run `node prototype/eval/prepare-sentence-iteration.ts`. This generator has no submission mode and does not load credentials. Request bodies are saved locally; no external API, upload or render occurs. Immutable artifacts are verified by hashes, including all original section results. The [fixture verification receipt](iteration-02/fixture-correction-verification.json) records approval, tests and current preparation.

## Remaining work

Subsequent local work completed: native frame preflight retained ten of the fourteen sentence-eligible historical candidates, with four native flags preserved. All ten technical survivors then rendered locally and passed existing media verification. No generation or ranking call was needed. See [frame outcomes](iteration-02-frame-results.md) and the [development review packet](iteration-02-review-packet.md). These are historical context-v2 survivors, not a live sentence-v3 trial or a new blind benchmark. Editorial decisions are pending; the earlier remaining-work plan below is retained for context.

These functions and prepared bodies are not yet integrated into a live runner. Next, check native frame eligibility of the retained historical pool and determine whether reranking that already-generated material can test the revised ordering without paying for another generation pass. Any live experiment needs its own concrete, manifest-bound scope and limits; the completed trial's unused allowance is not reused automatically. Finished-media review and semantic completeness remain required. The frozen 3/10 lecture and 33/90 global scores and the approved iterate gate are unchanged.
