# Task 2.14 — ready for owner approval

Current application-owned interface copy is catalog-backed, with a language-neutral typed helper boundary. English remains the only shipped language; the approved wording and designs are unchanged. References: PRD7.5, task2.14, design-spec copy requirements.

The remaining health fallback, complete credit-balance phrase and number formatting, toast notification/close labels, carousel/slide role descriptions and rate-limit exception message now use `en.ts`. Application callers import `lib/i18n`; English language/locale constants drive document/manifest/offline language and number formatting. The Node build imports the English `.ts` catalog directly for native type stripping. No locale picker, additional language, runtime translation request or dependency was added. Toast caller overrides and all error/status contracts are preserved.

Manual scope review covered login/account/deletion/settings, shell/navigation/balance/theme/install controls, shared components including accessible labels, interface-facing API messages, login email and generated manifest/offline copy. Caller-supplied labels/messages must remain catalog-derived. Developer/configuration/schema diagnostics, protocol identifiers, technical ARIA roles/hotkeys, customer content and fixture/docs content are outside translation copy. Framework default error/404 screens still require designed replacements in Task2.18 before launch; this task does not certify third-party internals or future screens.

## Validation

- Final static copy audit:79 source files, zero findings. Guard covers JSX/direct conditional/template display text, text-like attributes including role descriptions and value text, literal API error/messages and direct application imports bypassing the facade. It is a focused syntax guard, not a whole-program dataflow proof. Four deliberate negative probe kinds were caught and temporary probes removed; role-description/value-text coverage was subsequently added.
- Final lint/format/strict workspace types passed. Seven existing informational lint suggestions remain, with no errors/warnings. Combined-check test phase hit sandbox `spawnSync python3 EPERM`; the unchanged suite then passed with host subprocess permission:170 tests/14 files. Original failed-environment log is retained, not overwritten.
- Final Cloudflare Worker build exited0, offline-worker revision04d8e536180d2b72. First build also passed; final build includes carousel accessible-role copy.
- Playwright checked1440px desktop and390px phone in both themes:0 credits,1 credit,1,234 credits; notification region and close label; caller override region/close/class preserved; final carousel/slide descriptions; no horizontal overflow. Screenshots and separate initial/final JSON receipts retained.
- Local native Worker GETs: healthy configuration200/no-store; manifest/offline English declaration. Deliberately invalid APP_URL in isolated local state returned503/no-store and exactly the existing friendly catalog message, with no configuration details leaked. No user mutation, test email, upload or external provider request.
- Owned servers stopped and isolated browser contexts closed. No production deployment, new paid authority, commit or push. Existing production remains unchanged.

Files are inventoried with SHA256 in `files.json`; command/browser receipts are listed in `verification.json`. Task2.14 stays unchecked until owner approval under dev-prompt stepE. The next task is2.15 accessibility baseline; full original objective and Task1 ITERATE/Tasks4–6 gate remain intact.
