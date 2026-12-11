# Task2.5 shadcn preset argument correction

Owner-approved pnpm store correction succeeds: Tailwind4.3.5 and matching PostCSS installed (63616 exit0), scripts disabled. Added required Tailwind CSS entry, PostCSS config and TypeScript @ alias for the existing Next app.

shadcn4.24.1 init60567 stops before initialization: Invalid preset: radix-nova. Installed CLI lists nova, vega, maia, lyra, mira, luma, sera, rhea. The base remains a separate option.

Exact fix: retain --base radix and replace only --preset radix-nova with --preset nova. Run cached pinned CLI with existing absolute pnpm store and install scripts disabled. Then add only login-required shadcn button/input/label/input-otp/alert/card controls through CLI, apply approved tokens/layouts and validate. No framework replacement, paid service, email, deployment or credential operation. No alternate component library.

Corrected command from apps/web:

```sh
npm_config_store_dir=/media/dlaminimongi/Storage/devs/clipverti/.cache/pnpm-store npm_config_ignore_scripts=true npm exec --yes --cache /tmp/clipverti-npm-cache --package=shadcn@4.24.1 -- shadcn init --base radix --preset nova --yes --no-monorepo
```

Prepared only. Wait for owner input under dev-prompt.md Error Recovery. Task2.5 remains incomplete; backend checks35/35 already passed, final full checks await UI.
