# Task 2.13 — native fixture setup path correction

The approved lifecycle runner passes both light/dark cases, including actual compiled-worker cache/privacy/offline and waiting-update behaviour. The final native Cloudflare build passed (session68969exit0).

Native test setup then used apps/web/public/sw.js while the shell cwd was already apps/web, causing FileNotFoundError. The temporary _pwa-native-update.js was not created. The following server command still started because it was a separate shell line; no native assertions ran and no production action occurred.

Prepared fixture-only correction: create-native-update-fixture.py resolves the repository from its own file location, verifies the built asset directory and copies the exact compiled sw.js plus a comment to the owned generated _pwa-native-update.js. No application source, worker policy, build output code or dependency changes. Run this setup separately, inspect its exit status, then start the temporary local Worker and continue the approved native metadata/icon/account/update/theme checks. Remove only the owned temporary fixture after stopping the server. No native rebuild or repeated completed169tests/6UI/2static checks is needed.

Task2.13 remains incomplete/unchecked. No real account mutation, OS installation, push, deployment, provider/upload/email/paid action. Full dev-prompt objective and quality gates preserved.
