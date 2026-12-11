# Task2.5 dependency-store path correction

Auth backend passes all35 tests and strict/lint/format checks (session53093). Preparing required Tailwind4/shadcn login UI dependencies stopped before installation: pnpm ERR_PNPM_UNEXPECTED_STORE. The relative ../../.cache/pnpm-store option was resolved against the workspace root, selecting /media/dlaminimongi/Storage/.cache/pnpm-store/v11 instead of the existing repo store.

Exact recovery: rerun the same two pinned dependencies with the existing store's absolute path, from apps/web:

```sh
pnpm --store-dir /media/dlaminimongi/Storage/devs/clipverti/.cache/pnpm-store add --save-exact --ignore-scripts tailwindcss@4.3.5 @tailwindcss/postcss@4.3.5
```

No global configuration, pnpm upgrade, node_modules deletion, new store or reinstall. Preserve existing application/prototype dependencies. Install scripts remain disabled; dependencies remain exact-pinned. After success, continue required shadcn/Radix/Tailwind setup for approved login designs, then run validation and stop if another failure occurs. No email, paid plan, migration/deployment or secret/key operation is part of this correction.

Under dev-prompt.md Error Recovery, await owner input before executing this corrected installation. Task2.5 remains incomplete.
