# Task3.5 — owner approved complete

The real media probe checks staged video bytes rather than trusting the picker name/MIME or claimed duration. It uses FFprobe to inspect an MP4/MOV container and FFmpeg to decode an actual video frame. It requires a non-cover video stream, actual bytes within decimal5GB and a finite positive duration within90minutes. Silent video remains valid. It rejects text, audio-only containers, truncated input, disguised playlists, changed file identity and over-limit input. This is a media-probe/first-frame check, not an exhaustive full-file corruption scan.

Both native commands force the approved MOV/MP4 demuxer, disable external and absolute data references, restrict protocols to local file/pipe, use argument arrays without a shell and bound execution/output. Native decoding uses one thread. The CPU service streams a conditional private read to private temporary disk and removes the staged video afterward. It accepts only authenticated, unexpired requests matching the configured exact storage origin/bucket/owner namespace, refuses redirects, checks actual streamed size/ETag, and signs its result. Receipt identity includes the exact owner, upload, key, actual bytes and ETag; completed receipts can be reused without fetching/decoding again. An uncertain attempt remains unavailable rather than automatically repeating a potentially charged operation; operator recovery is needed for abandoned/in-progress receipts.

The Cloudflare adapter authorizes the signed-in owner and a completed UploadSession, checks R2's actual object size, signs a short-lived conditional GET, sends one authenticated request to the configured CPU endpoint and accepts only a signed result with matching identity. It rechecks session and object identity after the work. Missing service settings fail closed; browser-provided facts or unsigned results cannot make a video ready. There are no Project, job or credit side effects.

All299tests/24files pass, including26new probe cases. Strict types, lint, formatting and the96-source-file copy audit pass. Tests exercise actual locally generated tiny video files (including exactly90minutes/over90minutes encoded as single-frame timelines), text/corruption/audio/playlist rejection, sparse over-size stat checks, cancelled inspection, signed protocol, object ownership, changed size/ETag/session, cache reuse, conditional downloads and real loopback HTTP transport. Tests run sequentially and fixtures are removed. No user video, cloud storage request or paid provider was used. The final native Worker build passes through the demonstrated tracked PTY path, one worker/1536MBNodeheap. Cache revision: `c37e1ae53c1a96e8`. Sources remain unchanged after the build.

No new visual screen was introduced. Plain invalid-video, too-long, changed-file and unavailable messages are in en.ts for the already approved checking/rejection states. The source uploader still reports transferred parts waiting to be checked. Multipart commit, saved Project creation and mounting the full customer workspace remain3.6. That handoff must coordinate finalization/cancellation/account-deletion leases, invoke this probe, and record trusted successful evidence before a source becomes ready. Hosted CPU service deployment/configuration and a real storage-to-provider trial remain separate; this task grants no new upload or spending authority. Physical iPhone coverage remains deferred; Task1 stays ITERATE and Tasks4–6 stay gated.

Files created:

- `packages/shared/src/media-probe.ts` — strict identity/request/result schemas and domain-separated HMAC/job identity.
- `packages/shared/src/media-probe.test.ts` — contract/authentication/limit coverage.
- `services/processing/src/probe.ts` — real native local inspection and first-frame decoding.
- `services/processing/src/probe.test.ts` — actual synthetic native fixtures and boundaries.
- `services/processing/src/probe-service.ts` — authenticated bounded streaming/staging and receipt reuse.
- `services/processing/src/probe-service.test.ts` — service/auth/download/cache/HTTP behavior.
- `services/processing/src/probe-server.ts` — real Node HTTP transport for the CPU host.
- `apps/web/src/lib/uploads/probe.ts` — authorized completed-object adapter and plain failure mapping.
- `apps/web/src/lib/uploads/probe.test.ts` — access, object identity, signature, configuration and retry behavior.

Modified: `apps/web/src/lib/i18n/en.ts` (failure copy), `packages/shared/package.json` (contract export/pinned existingZod), `services/processing/package.json` (pinned existingZod), `pnpm-lock.yaml` (workspace importer links only). Offline installs used the existing store with scripts disabled. Generated `apps/web/public/sw.js` receives a build-derived cache revision only. Documentation/evidence is in `docs/task-3.5/`; append-only progress is in `tasks/living_log.md` and `prototype/eval/working-plan.md`. Task3.4 completion updates are separately owner-approved and remain uncommitted with this work.

Owner approved Task3.5 local implementation completion on2026-12-12, with the activation/integration boundaries above. No deployment, new provider key, media upload, migration, commit or push has occurred.
