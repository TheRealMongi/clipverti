# Iteration 01 — uncertain seventh call recovery proposal

Latest status (2026-11-23): **subsequent owner-approved curl recovery completed the pilot** with ten proposals and fifteen cumulative attempts, including both preserved unknown outcomes. See [completed results](iteration-01-results.md). The first recovery and its later interruption below are historical evidence; no additional replay is pending.

Status: **owner expressly approved one replay and continuation within the original 32-attempt/$0.75 limits on 2026-11-23**. The recovery guard/manifest were prepared and verified; type checking and forty-seven tests pass. The authorised replay succeeded, section 7 validated, and sections 1–6 were reused without uploads. The original seventh response remains absent/unknown and its reservation stays held. The next section-8 request failed with a new unknown response and diagnostic `ETIMEDOUT`; the runner stopped again at cumulative call 9. See `iteration-01-network-recovery.md` and `iteration-01/recovery/second-interrupted-checkpoint.json`. The first replay authority has been exercised and does not authorise replaying this new unknown. This is not a final selection, new Keep score or billing reconciliation. The proposal below is retained as the scope the owner approved.

Active recovery manifest: `iteration-01/recovery/manifest-302b124111b4da442cdfd3dcab494880c0ccd5edc5a084e6abe5ce5ac659f124.json`, file hash `8273fe3cf5df478962863e6105a55f7b79ea7b40af1db4084eb47c4b99195bd9`. Separate replay and execution approvals are in the same directory. All eleven section payloads/windows are unchanged. Original source implementations are archived as hash-verified `.snapshot` evidence. A new guarded ledger permits at most 25 additional attempts and $0.6037728 reserve after inheriting the original seven/$0.1462272. Combined caps remain unchanged. The explicit replay has its own response/intent paths and cannot fill the old unknown response slot. A new error stops the run again; one replay permission is not indefinite recovery authority.

## Observed state

The approved Groq lecture pilot validated sections **1–6 of 11**, each on its first response. Call 7 wrote a submission intent but no response was saved. The runner reported:

```
groq submission did not yield a saved response. No automatic retry: inspect the request and provider usage first.
```

The continuation process exited 1 and stopped. It only continued normal local rate deferrals; it did not replay this error. The run lock is absent. No final ten-candidate ranking exists yet. Six successful section results and their raw responses remain saved.

Checkpoint: `prototype/eval/iteration-01/interrupted-checkpoint.json`. Unknown request SHA-256: `b1b7a99bbbaf4b76e2fde7dd485d66422c0787c9c3eb379430fb8d0e6c938dc6`. Its intent was recorded at `2026-11-23T15:20:34.165Z`, with file hash `f16c70494dd89c6666d256648ac0b449e6386e1b051ef9b764baf7e1620dddfe`.

The transport error is sanitised by the existing adapter; no detailed underlying network cause or provider request ID survived. Therefore it is not established whether Groq processed, cancelled, rejected or charged call 7. Official [project documentation](https://console.groq.com/docs/projects) describes dashboard usage/logs, but read-only browser access failed with the tool error `Cannot read properties of undefined (reading 'timeoutMs')`. No provider-side reconciliation was achieved, and no general no-charge promise is substituted for this unknown request.

## Budget remains cumulative

Seven attempts are reserved: **$0.1462272** conservative capacity allowance, including the unknown call. No reservation is released. The original authority remains **32 total attempts and $0.75 usage**.

A recovery may use at most **25 additional attempts**, including a single expressly authorised new attempt for the uncertain section, remaining sections, ranking and malformed-response repairs. The new allowance must inherit and verify the seven original reservations and preserve their unknown/known attribution. At the same per-attempt maximum, 25 calls reserve $0.52224; old plus new maximum is **$0.6684672**, below $0.75. This is a cumulative usage-reservation bound at the verified tariff, not an actual invoice or a provider account-level billing control.

## Proposed recovery

1. Preserve the unknown intent, absent response, original ledger and interrupted checkpoint. Do not fabricate an HTTP error, turn it into a free request, fill its response path with a different attempt, remove its intent or reset the budget.
2. Prepare a narrowly scoped, separately logged recovery attempt for section 7, explicitly bound to the original request/intent and owner replay authority. Reuse all six validated section responses without uploading them again. Retain the transcript/analysis, context windows, model, proposal constraints and disabled fallback.
3. Bind any recovery-specific implementation/configuration in a new reviewed execution manifest. Its guard must verify the inherited original reservations, permit exactly the authorised uncertain-call replay, reserve any new attempt before upload and cap additional attempts at 25 with the original combined $0.75 ceiling. Add tests for preservation of unknown outcomes, no reset of old charges, no unauthorised duplicate submission and reuse of the six saved sections.
4. Resume only after the guard and manifest are verified. Stop again on any new HTTP/transport/validation error requiring recovery; no loop may turn one replay approval into unbounded uncertain retries. Local pacing can continue as before. The final ranking and any new Keep score remain unproven until actually produced/reviewed.

**Requested owner authority:** prepare and perform one explicit replay of the uncertain section, then continue the same lecture pilot within the original combined 32-attempt/$0.75 limits. The replay might be charged in addition to the lost-response attempt; both remain within the reserved allowance. No extra credits, higher ceiling, other source, provider fallback or hosted rendering is included.
