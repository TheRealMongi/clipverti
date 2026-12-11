# Task 2.6 test mock typing correction

The three auth test files passed all44 tests. The subsequent strict TypeScript check failed at google.test.ts:26 with TS2322: generic ReturnType<typeof vi.fn> includes a constructable mock and is not assignable to the Google token-exchange function signature.

Proposed correction is test-only: derive the exchange function type from the googleService dependency type, declare the mock as ReturnType<typeof vi.fn<Exchange>>, and instantiate it with vi.fn<Exchange>(async () => identity). This preserves the exact four-argument contract and typed recorded calls without changing production code or relaxing TypeScript.

After approval apply that correction, rerun strict package typecheck, then continue Task2.6. No external requests, emails, migration or deployment in this recovery.

## Resolution

Owner approved and correction applied2026-12-10. Strict web package typecheck passes; scoped Biome check passes; all44 selected authentication tests pass. Production logic and strict checking remain unchanged.
