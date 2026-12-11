# Offline pilot preparation recovery proposal

Status: **resolved after owner-approved offline correction and retry**. The preparer now reads validated index paths from `prototype/run-config.json`, binds that configuration and both indexes in the manifest, and excludes owner-selection overrides. During local preparation, a missing manifest-output parent directory was also corrected. The final offline retry exited 0; strict TypeScript and forty-four tests pass. No provider request occurred. The original proposal below is retained as history; the next external-call proposal is `iteration-01-live-proposal.md` and requires separate approval.

## Failure

`node prototype/eval/selection-iteration-pilot.ts --prepare` exited 1 before creating the pilot manifest or output directory:

```
Selection corpus indexes do not match the eligible approved inputs.
```

No provider request, media processing or charge occurred. All forty-two relevant selection/window, budget-ledger and approval tests and strict TypeScript checking passed before real-source preparation was attempted. They did not exercise the production index-path wiring, which this preflight caught.

## Verified cause

The new preparer hardcoded older `corpus-1541780fec367fe75973968b12606d75f415ce82c178ba43ce5d6948c0e9bd65.json`, byte hash `6caa7dc1e552945867781233b07f439bd5dc825998025b43544a3d1565552fab`. The accepted analysis index binds transcript index byte hash `748ceeb48aaa58b42ea1d035abc38043271ef6b1dfc9bb7747cb5980f6e70bed`, which resolves to `corpus-c5ca501c42975cc5a647abb95df0d1f30f27e6acf33b37aa7f949e29f717b23e.json`.

The newer index is already named in `prototype/run-config.json` and the accepted corpus pipeline. Both indexes list the same nine sources. Their ADDED-10 transcript artifact hash is identical and matches the accepted analysis entry. This is stale path wiring, not a missing/corrupt lecture, changed rights, changed review data or a need to retranscribe/reanalyse.

## Proposed correction and retry

1. Read only `transcriptIndexPath` and `analysisIndexPath` from the existing run configuration, validate them and resolve them relative to `prototype`. Do not import owner-selection overrides into this new model-only pilot.
2. Retain all corpus permission, eligibility, identity and checksum checks; bind the run-config hash in the new pilot manifest as well.
3. Add a regression check for the index loader/manifest binding, rerun affected tests/type checking and repeat **offline `--prepare` only**.
4. Inspect the new windows for zero intersected word boundaries, preserved coverage/token bounds and zero response/intent files. Then present the executable manifest and its capped request proposal before any live call.

This recovery proposes no upload, API call, credit purchase or use of the not-yet-approved $0.75 pilot allowance. Request only approval to correct the wiring and repeat local preparation. The later provider trial still needs separate approval.
