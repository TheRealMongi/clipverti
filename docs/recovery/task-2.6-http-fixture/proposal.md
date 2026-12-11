# Task2.6 HTTP fixture typing correction

Strict web typecheck reports google-handler.test.ts:54 TS2353: GOOGLE_SIGN_IN_ENABLED does not exist in type GoogleEnvironment. The production handler intentionally exposes only its required DB/AUTH_SECRET fields in that interface, while runtime schema validation reads the larger environment object.

Proposed test-only correction: assign `{ ...env(), GOOGLE_SIGN_IN_ENABLED: "false" }` to a local `disabledEnvironment` variable before passing it to handleGoogle. This uses structural typing for the realistic full environment fixture, preserves disabled-feature runtime coverage, and adds no casts or compiler relaxation. No production behavior changes.

After approval run strict typecheck and the selected authentication tests serially. Continue UI validation and provider setup only after those pass. No credentials or external requests in this recovery.

Resolved with owner approval2026-12-10. Strict web typecheck and all51 auth tests pass.
