# Sentence provider adapter — verified offline

The owner approved the prepared adapter correction. `selection-sentence-provider-adapter.ts` now connects the orchestration's request interface to the existing saved-request/response engine, using an opt-in source-bounded `sectionMessages` input. Exact earlier engine bytes are archived by SHA-256; default prompts remain unchanged. Canonical start/end windows exclude token-count/hash metadata, and actual section-body hashes must match the approved manifest.

Preparation can save requests without approval but cannot submit. Execution requires detached owner authority bound to the exact manifest, source inputs, permission evidence, implementation files, pinned Groq model and reference tariff. Each actual submission—including the bounded malformed-output repair—reserves worst-case capacity in the same durable ledger. Known saved responses are reused; uncertain submissions remain reserved and cannot be replayed automatically. Provider fallback is disabled. Local account pacing remains shared through the existing engine and returns a distinct deferred status; the adapter does not invent quota-reset times.

The reservation is a local conservative reference-tariff guard, not an account-level billing limit or invoice. Before a new live trial, recheck the provider tariff and freeze the actual trial manifest/limits for owner approval. The previous trial's unused authority is not reused.

## Verification

Strict TypeScript and **104 tests pass** across provider adapter, orchestration, native adapter, sentence helpers, existing selection/snapping and budget guards. Eight provider-adapter tests include exact offline preparation, refusal without approval, canonical prompts across the complete mocked pipeline, ranking-pool integrity, repair accounting, saved-result reuse, refusal of uncertain replay, exhausted allowance, altered inputs, HTTP failure without fallback and corrupt-response detection.

The approved patch fixed the unsupported constructor shorthand and request-window metadata leak. After that correction, five targeted tests hit the default five-second deadline while running together. All fifteen targeted tests passed serially with a thirty-second test-only timeout; the same settings then passed all 104 tests. Production timeouts and cut/cost guards were unchanged. Tests use synthetic transport responses and temporary manifests/approvals; no real provider call, API-key use, upload or new editorial score occurred.

The constructor/prepare API and provider executor are implemented and tested, but no current independent-source processing manifest is ready or approved. Source transcription/analysis, complete blind picks and concrete trial authority remain prerequisites to a live run. This checkpoint does not claim a finished independently tested model or unlock heavy build work.

## Blind review checkpoint

Active source remains The Mentalist S01E08, `HELDOUT-02`. Three provisional independent picks are saved:

1. 00:16–01:20 — a good introduction (owner corrected the initial reason; original event retained).
2. 01:33–03:00 — good setup (exposition).
3. 03:06–03:43 — “I love an early twist.”

Pick 4 is pending. Final ranking and exposure confirmation will follow all five picks. No suggestions have been generated or shown for either supplied episode. The original 33/90 benchmark and the separate 9/10 development survivor review remain unchanged.
