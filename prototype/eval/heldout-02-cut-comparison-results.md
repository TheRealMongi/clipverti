# HELDOUT-02 offline cut-planning comparison

The approved local comparison is complete and independently verified. Using the snapper's existing frame-room preference increases native-eligible candidates from **7 to 17**, on the same 45 saved proposals, without changing the original trial result or making an API call.

| Outcome | Original ordinary mode | Scoped frame-room mode |
| --- | --- | --- |
| Saved generated proposals | 45 | Same 45 |
| Sentence/word-preflight eligible | 18 | 18 |
| Zero-width endpoints among preflight survivors | 18 | 1 |
| Native eligible | 7 | 17 |
| Native rejected | 11 | 1 |
| Post-native overlap exclusions | 0 | 0 |

Sixteen proposal decisions differ. The original ordinary preflight is reproduced exactly by the unchanged default path. Revised cuts use identical strict scoped options in sentence preflight and independent native reconstruction. The measured 0.042000000000371074-second preference is advisory; every accepted cut was checked against actual source timestamps, complete protected speech, context preservation, shot checks and unchanged movement/duration constraints. No zero-width interval was widened through speech and no frames were interpolated.

All 60,614 source frames are timestamped; the source has no untimed tail. Native comparison session **15486 exited 0**. All 67 relevant tests in five files and strict TypeScript pass after the owner-approved two-fixture correction. Original helper/adapter bytes, original independent result, all forty-five old/new outcomes and frozen blind picks remain preserved.

## Evidence

- [Preflight comparison](iteration-03/heldout-02/cut-comparison/preflight-comparison.json), SHA-256 `d07f53eacc1caadda5ba0c0b661ef1bd595e1c427705f6b0d4a14f7015a37c0f`.
- [Native comparison](iteration-03/heldout-02/cut-comparison/native-comparison.json), SHA-256 `eac797d5e0ed8fe00564a3f6b0d7e99f782f55db9d9c73642246e930646dd41d`.
- [Independent verification](iteration-03/heldout-02/cut-comparison/verification.json), SHA-256 `e3e82d5813243c923799070fa69f5c3d97eba5cf5276d6d5f9a02f21bc56ec1b`.
- [Local cost evidence](../costs/iteration-03-local-cut-comparison.json): 835.967453 seconds parent-observed wall time after adapter creation, 37.463782 parent CPU seconds, child CPU unknown. These measurements exclude initial source verification and do not establish full-job/hosted costs. No provider or hosted GPU request occurred.

Verification independently recomputed both modes, checked every native outcome/cache hash and scoped policy, confirmed all accepted frames preserve the requested interval without intersecting timed words, verified input/protocol/permission/archive references and confirmed the exact original result SHA is unchanged.

## Meaning and next dependency

This establishes a technical yield improvement on an exposed, post-hoc development comparison. It does **not** establish 17 good standalone clips, an independently repeated model result or a passing Keep rate. The seventeen survivors are an unranked pool. No new ranking, render, owner review or editorial score has occurred. Original independent trial remains `insufficient_candidates`; original 33/90 and separate 9/10 development scores are unchanged. The gate remains iterate.

Implementation files changed: `stages/selection-sentences.ts` adds strictly validated optional boundary policy; `stages/selection-native-adapter.ts` binds that same optional policy into reconstruction/cache provenance; their adjacent test files cover opt-in/default behaviour, scoped reconstruction and strict protection. No default selection prompt, ordinary preflight path, cut guard or live trial was changed. Reports, archived snapshots and private comparison/cost artifacts retain the approved recovery history.

The full orchestration still uses the ordinary mode unless a later explicit integration supplies the new policy consistently. Next is to prepare that scoped integration and a concrete ranking/review path for the seventeen measured candidates. Any new provider request needs separate scope; current approvals covered the completed trial and offline comparison. A future independent quality test is still required before a go decision.
