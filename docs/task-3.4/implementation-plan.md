# Task 3.4 — picker/dropzone and active-upload lifecycle

Req 5/9, depending on approved Task3.1 desktop/mobile/light/dark designs and completed3.2–3.3. Reuse the calm blue/neutral/Inter system and existing shadcn controls. No new screen design or platform/probe implementation.

- Build UploadDropzone desktop and UploadPicker mobile, single-file validation before initialization, same-file reselect for saved progress, explicit pause/resume, real transfer phase/progress and persistent keep-page-open reminder.
- Deliver the source-upload composition as VideoUpload, exercised inside the shared shell in an isolated browser harness. Mounting the full customer workspace follows authoritative video checking and Project stages (3.5–3.6), avoiding unfinished navigation/platform/job controls in production. No fake ready/probe/success or progress percentage.
- Restore owner-scoped checkpoints; serialize local actions and ignore stale async updates on unmount. Keep selected File only in memory. Pause on page exit; resume requires reselect after reload. Prevent accidental drop navigation outside the picker.
- Wake lock while transfer/reconnection is active, release on stop/hidden/unmount, reacquire on visible return, handle denial/unsupported without failing upload. No background-upload promise.
- Implement authenticated rate-limited DELETE /api/uploads for replacement/cancellation. Abort known R2 multipart before forgetting local state. Wait for unexpired initialization lease, block fresh signing while aborting, retain cleanup handle on failures, enforce owner/session/deletion guard. No migration or production deployment; later finalization must coordinate lifecycle before adding commit.
- Browser-only config projects only public R2 origin/bucket/enabled status, never signing secrets. Disabled environments show actionable notice and cannot upload.
- Unit checks for validation/wake lifecycle/cancellation access/races; UI checks at desktop/phone in both themes with isolated local intercepted requests/synthetic bytes. Strict checks, copy audit, build; no real upload, model calls, paid usage or deploy authority.

References retrieved2026-12-12: MDN Screen Wake Lock API and input file/capture; React useEffect cleanup/useSyncExternalStore; Cloudflare R2 multipart abort reference. Follow visibility lifecycle, no capture attribute forcing a camera, and report transfers as waiting to be checked. Task1 ITERATE/Tasks4–6 gate and deferred physical iPhone retained.
