# Iteration 01 — second transport interruption and approved recovery

Latest status (2026-11-23): **completed successfully**. The single authorised section-8 curl replay succeeded; sections 9–11 and both ranking merges then completed. Ten proposals are saved. Cumulative usage is **15/32 attempts**, including thirteen saved successful responses and both older unknown outcomes. Conservative reservations total **$0.313344/$0.75**; actual billing remains unverified. No further requests are running. See [completed results](iteration-01-results.md) and [audit](iteration-01/curl-recovery/completed-result-audit.json). The earlier checkpoints below preserve the recovery history; they are superseded by this completion status. Proposal boundaries still require snapping and review; no new Keep score or go decision is claimed.

Status: **owner approved the one-time section-8 curl replay and continuation under the original combined limits**. The opt-in curl transport, two-generation inherited ledger, unchanged payloads and new manifest were verified; type checking and fifty-two relevant tests pass. The authorised replay succeeded as cumulative call 10 and section 8 validated, with all seven prior sections reused. Both older unknown responses remain absent and held. The pilot is continuing through local account pacing; no final selection or new score is claimed yet. The proposal below preserves the approved scope.

Active manifest: `iteration-01/curl-recovery/manifest-466ebf14400676a02356ba1755a966f44b832216ce9a33e11a5870023a153c26.json`, file hash `27eac63e6ae6e3580094ff857bc7e50bd37190ead17770ec5909ea69760e6a5b`. Detached replay/execution authority are saved alongside it. The guard inherits all nine earlier reservations, including the charged replay and both unknowns, and allows at most 23 additional calls/$0.5619936. Real curl stdin-header connectivity was checked with an unauthenticated HEAD request before live use. The API key travels through stdin; private temporary JSON payload files are removed after each attempt, and no key is placed in command arguments/logs. Curl automatic retries and redirects remain disabled.

## Current result

The owner-authorised replay of section 7 succeeded as cumulative call 8. Sections 1–6 were reused without resubmission. The next request, section 8 / cumulative call 9, failed before a response was saved. The process exited 1 and stopped. There are **seven validated sections of eleven**, no final ranking, and no new editorial Keep score.

Unlike the first lost-response event, the new sanitised diagnostic records `TypeError`, cause **`ETIMEDOUT`**. It contains no credentials, stack or free-text request data. The outcome remains unknown: a client transport timeout does not prove Groq did not process or charge the request.

Checkpoint: `iteration-01/recovery/second-interrupted-checkpoint.json`. The new unknown body hash is `434454f94947cdb06a4f1b3af3c26f4375d56ccb4c3ca140e8e5bbc8f47d2263`; intent hash `69934a4c6ca3df1004c971c8ab379af8aae8c07fd9baa6d785c6338faf0c7d7b`, recorded at `2026-11-23T15:41:37.314Z`. The separate transport diagnostic has hash `0768cde01667ffa516e97b0617a4b66f78d415d4e53162ce51cc0e1f673b15bf`.

## Read-only connectivity evidence

An unauthenticated IPv4 curl HEAD probe reached `https://api.groq.com/` and received HTTP404 in about 0.91 seconds; that confirms connectivity, not inference acceptance. An IPv6 curl probe could not connect. A Node fetch HEAD probe with IPv4-first ordering and automatic family selection disabled also timed out after ten seconds. Therefore IPv6 alone is not an established explanation. No inference or transcript was submitted by these probes. The available evidence supports testing curl as an alternative to the intermittently failing Node fetch path, without claiming a proven network root cause.

## Proposed bounded recovery

1. Preserve both unknown intents and all nine reservations. Preserve seven accepted section results. Do not overwrite unknown response slots, fabricate provider statuses, reset cumulative usage or resend successful sections.
2. Prepare an opt-in **curl-based Groq transport** for this pilot. Retain the exact model, prompt bodies, output caps, source/window checks, account pacing, one malformed-output repair, disabled fallback and cumulative call/cost guard. Use a fixed HTTPS endpoint, bounded connect/overall timeouts, no curl automatic retries or redirects, bounded response capture and credential handling outside process arguments/logs. No key rotation, billing change or provider switch is required.
3. Authorise **one explicit new attempt for section 8**, using its own approval, intent and response evidence. This is distinct from the section-7 replay permission, which has already been exercised. A new uncertain outcome must stop again rather than treating this as permission for endless replays.
4. Bind the two ledger generations, prior replay provenance, both unknowns, seven successes and current implementation in a new execution manifest. Verify/test the inherited accounting and transport before launching. Continue sections 9–11 and ranking only within the same approved pilot scope.

## Limits are unchanged

Nine attempts currently hold **$0.1880064** in conservative reservations, not a provider invoice. The first original call 7 remains unknown even though its explicit replay succeeded; the later call 9 is separately unknown. Neither reserve is released.

At most **23 additional attempts** remain under the original **32 total attempts**. Remaining dollar allowance is **$0.5619936** under the original **$0.75** ceiling. With the same full-capacity per-attempt reservation, the maximum old-plus-new reserve remains **$0.6684672**. Every replay/error/repair consumes its own allowance. This proposal adds no source, credits, provider fallback or hosted rendering.

**Requested authority:** prepare/use the curl transport, explicitly retry section 8 once, then continue the lecture pilot within the original combined 32-attempt/$0.75 limits. Potential duplicate charges for both uncertain attempts remain included in those limits. This document is a proposal, not that authority.
