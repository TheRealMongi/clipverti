# Ranking-only preparation — fixture canonicalisation

Status: **owner-approved fixture-only correction applied and verified; ranking request prepared offline, no live authority or request exists**.

Offline token counting confirms that all seventeen measured candidates fit one full-passage ranking request: 3,479 input tokens, below 4,800. Added opt-in boundary policy to full orchestration and a strict ranking-only provider scope that binds the exact pool, count and body hash, forbids generation or changed candidates, and retains the existing detached-authority, correction and cost guards. Original orchestration/provider bytes are archived under `iteration-03/heldout-02/ranking-scope/archives/`. Ordinary defaults remain unchanged.

Strict TypeScript passes. Of 77 relevant tests, 76 pass and one new fixture fails at constructor verification with `Prepared ranking-only body differs from the fixed approved pool.` The fixture computes a body hash from raw synthetic objects whose property insertion order differs from shared clip-schema output. The constructor correctly validates and canonicalises the saved pool, producing a different JSON body string. The test never reaches its intended authority/correction assertions.

Prepared exact two-line fixture-only change in `iteration-03/heldout-02/ranking-scope/fixture-recovery/fixture-only.patch`: import the existing `clipSchema` and parse each synthetic candidate through it before freezing the fixture's pool/body hash. Before/proposed hashes and full snapshots are beside the patch. No production code, schema strictness, pool/body hash check, cut rule, approval rule or spending guard is changed by this correction.

Proposed recovery: apply only that fixture normalisation, rerun strict TypeScript and the same 77-test suite, then continue offline preparation using schema-validated real candidate objects. Verify actual request bodies and the real saved-data orchestration before seeking any new provider authority. This does not authorise model calls, source uploads, paid usage or replacement of the failed independent score.

No real ranking scope has been finalised, no owner execution approval created, no real orchestration replay run and no provider request sent. The new ranking-only integration remains unverified until tests pass. Await owner input under `dev-prompt.md` Error Recovery before the fixture correction/test retry.

## Approved recovery completed

Owner approved “fixture-only correction and test retry approved”. Applied exactly the proposed shared-schema normalisation in the test fixture and verified its proposed SHA-256. Strict TypeScript and all 77 relevant tests in six files pass. No production validation was changed by this fixture correction. The earlier failed fixture and proposed bytes remain archived.

Continued offline preparation with schema-validated real candidates. A real saved-data replay verified fifteen generation reads, exact revised preflight and native-batch reuse; ranking was explicitly simulated for orchestration verification only. It produced no actual model selection. [Concrete ranking-only proposal](heldout-02-ranking-proposal.md) now binds the actual seventeen-candidate pool and one full-passage body at 3,479 tokens. Independent verification confirms exact pool/body hashes, local refusal without owner authority, one offline request file and zero submission intents/reservations. No provider call, paid-use authority, native rescan, render, score or gate change occurred. New fixed-pool execution still needs separate owner confirmation.
