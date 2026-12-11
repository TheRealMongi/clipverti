# Task 2.2 local compiler-output recovery proposal

Prepared, not applied. Task remains incomplete; no deployment, DNS or mailbox changes.

The first OpenNext/Next.js build (session 75468) exited 1: `Could not parse output from TypeScript's --showConfig.` Read-only diagnostics reproduce Next.js's own subprocess helper exiting 0 with empty stdout/stderr. Running the compiler directly prints valid JSON; the installed TypeScript 5.9.3 compiler API reads and parses this same project with no errors and strict=true. The underlying empty child-output transport cause is not established.

Exact proposed change to apps/web/next.config.ts:

```diff
-  experimental: { cpus: 1 },
+  experimental: { cpus: 1, useTypeScriptCli: false },
```

Next.js 16.5.1 exposes this option in its installed configuration types and load-jsconfig implementation. It selects the installed TypeScript compiler API rather than the subprocess JSON path. Type checking, strict flags, the single-worker limit and all dependency pins remain enabled/unchanged. No dependency upgrade, package patch or ignored build error is proposed. Snapshot and before/after hashes are in proposal.json.

After owner approval: apply this exact snapshot, format and run the existing checks serially, then retry the worker build once under the same 1536MB Node heap and single-worker limit. If successful, verify the bundle in local Wrangler with the existing health/configuration route. Stop and report any new failure. No model call, upload, hosted compute, account change, live deployment or DNS mutation is included.

The developer prompt's Error Recovery section requires “Wait for user input”, so no correction or build retry has been performed yet.
