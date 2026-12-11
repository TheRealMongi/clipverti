# Task 2.2 generated-artifact lint recovery

Prepared, not applied. Domain-only migration has been verified complete in its separate checkpoint.

Under the owner's retry/proceed direction, applied the exact previously prepared Next.js compiler-API option; strict TypeScript checking stays enabled. Validation session 21655 then stopped at lint before type checks/tests/build: Biome includes generated files under .next and .open-next because its apps/** scope includes those paths and VCS integration is disabled. Errors include generated empty interfaces and vendor loose comparisons. These are not authored source to edit or suppress rule-by-rule.

Exact proposed correction to biome.json files.includes: retain every positive pattern and append:

```json
"!!**/.next",
"!!**/.open-next",
"!!**/.wrangler"
```

This excludes build/runtime output directories from lint/format/indexing. Authored app, services, shared modules and root tooling remain included; all lint and strict TypeScript rules remain unchanged. Do not enable Git integration (the protected Git metadata is not a usable checkout), delete artifacts, edit generated code or disable checking. Installed Biome 2.6.10 schema and the [current configuration reference](https://biomejs.dev/reference/configuration/#filesincludes) confirm force-ignore directory syntax.

After approval: apply only the hash-bound adjacent snapshot; format its JSON, run pnpm check serially, then perform the original one permitted local worker build retry under the 1536MB heap/single-worker limits. No new build has run yet. If successful, continue local runtime/configuration verification; stop and report any new failure. No live deployment, paid usage, model request, source upload or prototype retest is included.

The original dev-prompt.md Error Recovery says “Wait for user input”, so this additional configuration correction and validation retry await owner approval.
