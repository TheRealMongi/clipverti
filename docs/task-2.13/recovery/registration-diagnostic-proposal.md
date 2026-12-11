# Task 2.13 — registration/control diagnostic

Owner-approved animation wait applied. All six install UI variants pass: desktop/simulated iPhone/Android, both themes; actual48px targets, focus trapping/Escape/return, single-use/pending/dismissal/error/accepted install states, update dismissal and actual installed signal handling. No OS app installation occurred.169 tests/types/lint/format remain passing.

The compiled-worker browser check timed out in its broad registration stage. At failure the worker was activated and its static cache existed. This does not identify whether the activation wait, navigation-control wait or later UI wait stalled. It does not yet prove an app/service-worker defect. Offline/privacy/update integration assertions have not run or passed.

Prepared registration-diagnostic.cjs uses a fresh isolated localhost context, records exact activation and post-reload control checkpoints, scope/script URLs/states/cache names/UI state and closes the context. Uses bounded15s/10s waits and no app change, force activation, clients.claim, real installation, API account action or external request. After approval, run this reader-only diagnostic once, report the evidence and prepare any necessary specific fix. Preserve completed tests/UI captures. No automatic functional retry or policy weakening.

Task2.13 remains incomplete/unchecked; full goal and quality gates unchanged.
