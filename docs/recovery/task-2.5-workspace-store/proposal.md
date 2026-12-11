# Task2.5 generator subprocess store correction

Preset correction succeeds. shadcn4.24.1 init65132 passes preflight, framework, Tailwind4, aliases, registry and writes apps/web/components.json. It then fails installing dependencies because spawned pnpm does not inherit npm_config_store_dir; it selects /media/dlaminimongi/Storage/.pnpm-store/v11 instead of existing workspace .cache/pnpm-store/v11. No component files created; pinned Tailwind/PostCSS from prior success remain.

Prepared exact pnpm-workspace.yaml snapshot adds only:

```yaml
storeDir: .cache/pnpm-store
ignoreScripts: true
saveExact: true
```

These are project-scoped settings for generator subprocesses as well as direct commands; no global configuration, library/framework change, deletion, reinstall or new store. Installed pnpm12 documentation supports storeDir in the workspace file (https://pnpm.io/settings). Explicitly verify pnpm store path from both root and apps/web before installation; both must equal existing repo .cache/pnpm-store/v11. Stop if not.

After approval, apply hash-bound snapshot, verify store resolution, then resume pinned shadcn init with --base radix --preset nova and --force only to complete the partial components.json initialization. Inspect generated changes and keep only login prerequisites. Add approved login components through CLI, apply tokens/layouts, then validate. Preserve existing backend35-test evidence, rerun full checks after UI. Do not mark Tasks2.9/2.10 complete merely from these prerequisites.

No paid plan, emails, secrets, remote migration or deployment. Await owner input under dev-prompt.md Error Recovery. Task2.5 remains incomplete.
