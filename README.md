# Clipverti

Clipverti turns a long video into short clips for review and export. Development follows [dev-prompt.md](dev-prompt.md), the [PRD](tasks/0001-prd-clipverti.md), and the [task list](tasks/tasks-0001-prd-clipverti.md).

## Workspace foundation

Use Node 24.19 or later in the Node 24 line and pnpm 12.23.0. Dependencies are pinned exactly; commit the generated pnpm lockfile.

```sh
pnpm install --frozen-lockfile --ignore-scripts --store-dir .cache/pnpm-store
pnpm check
```

The workspace contains `apps/web`, `services/orchestrator`, `services/processing`, and `packages/shared`. Application packages use the local `@clipverti/shared` workspace dependency. Strict TypeScript, Biome linting/formatting and Vitest are configured from the root.

This Task 2.1 foundation contains package/configuration files, not product screens or processing endpoints. Package TypeScript configurations are ready to include future `src` files. Vitest discovers adjacent tests under those source directories and permits an empty suite at this initial scaffold stage; that is not a product-test pass. UI implementation and Cloudflare setup begin in their later subtasks after the required design and configuration decisions.

Individual commands are `pnpm lint`, `pnpm format:check`, `pnpm format`, `pnpm typecheck`, and `pnpm test`. Type checking visits the root tooling configuration and every workspace package. Formatting/linting cover the new application workspace and root tooling files. Workspace test discovery does not include prototype experiments.

## Prototype and current gate

The [prototype](prototype/README.md) retains its existing npm lockfile, model environment, saved evidence and explicit API scopes. It is intentionally outside the pnpm application workspace. Continue its commands with `npm --prefix prototype ...`.

The owner authorised Tasks 2–3 alongside the bounded Pheello quality cycle. Tasks 4–6 remain gated until an owner-approved GO. No deployment, paid service, upload or inference is activated by installing or checking this foundation. The [durable working plan](prototype/eval/working-plan.md) records the cycle exit and decision requirements.
