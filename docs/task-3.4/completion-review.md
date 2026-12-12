# Task 3.4 — owner approved complete

The desktop dropzone and mobile native file picker now drive the real resumable transfer core. They accept one MP4/MOV within the configured size limit, reject invalid selections before upload initialization, and restore saved progress. After a reload, the user selects the same file again; acknowledged chunks are verified and skipped. Pause/resume, actionable error focus and plain progress are implemented. The mobile picker leaves gallery/files choices to the device instead of forcing camera capture.

Active uploads show the keep-page-open reminder. Best-effort screen wake locks follow activity and page visibility, release on pause/completion/unmount, and handle late acquisition safely. Unsupported or denied locks do not block upload. This does not promise background upload or physical iPhone compatibility.

Removing an upload requires authenticated, owner-scoped, rate-limited server cleanup before deleting its local checkpoint. Cleanup waits for live initialization, blocks fresh signing while aborting, retains the remote cleanup handle on failure and refuses completed-source cancellation. A failed cleanup leaves the saved upload available. No Project, processing job, rights record or credit charge is created.

All 273 tests pass, including 21 new cases for selection/config, screen lifecycle, controller concurrency/unmount and cancellation isolation/failures. Lint, formatting, strict types and the 95-source-file copy audit pass. Browser checks pass at desktop 1440×1000 and phone 390×844 in both themes, with 16 screenshots. Two additional cases verify keyboard file selection/pause, focus clearance above the action bar, outside-drop prevention, wake-lock denial/absence and disabled-upload behavior. All browser requests were intercepted; no cloud upload occurred. Desktop Light and mobile Dark active screens were visually inspected. Sources remain byte-for-byte unchanged since those checks.

The final native Worker build passes using one build worker and a 1536 MB Node heap in the owner-approved tracked interactive terminal. Two earlier non-PTY attempts terminated143/SIGTERM during tracing; their logs and the read-only diagnostic are preserved. The successful execution path does not establish the original signal sender. No tests or browser checks were repeated during the build recovery, and no production deployment occurred.

PRD mapping: Req 5 is covered by the desktop drop interaction and native mobile picker; Req 9 by the active-upload reminder and best-effort screen wake lifecycle. Req 6–7 transfer behavior reuses completed Task3.3. Approved Task3.1 source layouts and semantic tokens are retained. The source composition is verified inside the shared shell in an isolated harness; mounting the full customer workspace follows video checking and saved Projects in3.5–3.6. Transferred parts are explicitly reported as waiting to be checked, not a committed/probed/processing-ready video.

Application files created:

- `apps/web/src/components/uploads/UploadDropzone.tsx`
- `apps/web/src/components/uploads/UploadPicker.tsx`
- `apps/web/src/components/uploads/VideoUpload.tsx`
- `apps/web/src/lib/uploads/cancel.ts`
- `apps/web/src/lib/uploads/controller.ts`
- `apps/web/src/lib/uploads/controller.test.ts`
- `apps/web/src/lib/uploads/public-config.ts`
- `apps/web/src/lib/uploads/selection.ts`
- `apps/web/src/lib/uploads/selection.test.ts`
- `apps/web/src/lib/uploads/wake-lock.ts`
- `apps/web/src/lib/uploads/wake-lock.test.ts`

Application files modified: `apps/web/src/app/api/uploads/route.ts` adds DELETE, `apps/web/src/app/globals.css` styles the source composition, `apps/web/src/lib/i18n/en.ts` supplies all new user copy, and `apps/web/src/lib/uploads/handler.test.ts` covers cancellation. Generated `apps/web/public/sw.js` changes only its cache revision to `f5f4abc44a79d2c4`.

Documentation/evidence: `docs/task-3.4/` contains the plan, isolated harness, browser scripts/results/screenshots, strict-check/audit/build outputs, approved recoveries, source hashes, this review and a full changed-file manifest. Append-only progress lives in `tasks/living_log.md` and `prototype/eval/working-plan.md`. See `verification.json` for current results.

Owner approved Task3.4 completion on2026-12-12. Physical iPhone coverage remains explicitly deferred under2.17. Task1 remains ITERATE and Tasks4–6 remain gated. No migration, real-media upload, external model call, paid usage, deployment, commit or push is part of this task cycle.
