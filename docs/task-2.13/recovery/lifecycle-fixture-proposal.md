# Task 2.13 — settle and guard the local lifecycle fixture

The approved static check obtained a controlled document and passed all assertions before its final light-mode lifecycle stage: public credential omission; only public assets cached; private/API/query exclusions; cached public asset available offline; private API and signed media fail offline; generic offline navigation is themed, usable and contains no private identity; retry returns to the online fixture. The dark case has not run.

The lifecycle test then threw TypeError reading endsWith on an undefined field. Its failure snapshot omitted those lifecycle fields, so it cannot establish an activation-policy failure. Source inspection shows that after reconnect it waits for a heading, then starts registration of the artificial update; the fixture’s own sw.js registration may still be pending. The test also waits for a merely truthy waiting slot, then reads a separate registration reference without guarding absent fields.

Prepared test-only runner: check-worker-lifecycle.proposed.cjs. Await the reconnecting fixture’s registration promise and ready state; retain the actual returned update registration; wait for its exact expected waiting-script URL; guard all lifecycle URL assertions and include active/waiting/installing fields on failure. No new worker behaviour, force activation, cache-policy change or relaxed assertion.

Requested next action: apply/run this prepared two-theme static fixture check once, then continue the final native build/verification if it passes. Repeating the light setup is justified by the fixture-sequencing change and recreates the exact reconnect-to-update transition. Preserve completed169 tests/types/lint/format and six install UI cases. Stop on any further failure with the precise lifecycle snapshot.

Only localhost fixture reads/registrations in isolated contexts; no actual OS app installation, deployment, account/API mutation, push, external provider/upload/email/paid use. Task2.13 stays incomplete; full objective/quality gates unchanged.
