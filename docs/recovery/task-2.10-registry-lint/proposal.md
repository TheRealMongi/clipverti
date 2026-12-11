# Task 2.10 generated registry lint recovery

The first full `pnpm check` stopped at lint:3 errors and16 warnings. Type checking/tests did not run. Generated React namespace imports used only as types trigger useImportType; toggle-group also needs its VariantProps import marked type-only. Upstream Carousel div roles trigger two useSemanticElements errors; upstream Slider positional thumb keys trigger one noArrayIndexKey error. Informational diagnostics in existing files are not the failure cause and will not be modified.

Prepared exact snapshots and original/replacement SHA256 values are in files.json. Change only type-only import syntax in the affected copied components. Add two narrowly scoped file-rule annotations: Carousel preserves its upstream region/slide roles; Slider preserves fixed positional thumb identity. No rules disabled globally and no registry behavior, component props, auth, database, API, theme logic or UI design changes. Do not rewrite the upstream controls to satisfy stylistic rules. Preserve approved token/shape/copy changes.

After owner approval, verify each original hash and apply the snapshots, run Biome formatting on those files, then rerun validation. If checks pass, continue the already-authorized local harness/Playwright and build verification. Stop on another failure. No new emails/uploads/hosted changes/provider calls or paid usage. Owner-approved revision2 designs remain in force; Task2.10 is unchecked.

This recovery is pending under dev-prompt.md Error Recovery: “Wait for user input.”

## Final status

Owner-approved recovery applied. Relevant strict/unit/component/theme/native screen and first-paint verification now passes. Final task review: docs/task-2.10/completion-review.md. Task checkbox awaits separate owner completion approval.
