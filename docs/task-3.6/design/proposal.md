# Task3.6 — saved-source project detail supplement

Prepared for owner review before production UI implementation. Reuses approved Task2.18 project list/empty/loading/unavailable states, Task3.1 source summaries, current shells and optionB semantic tokens/Inter/shadcn controls. The existing “Ready” design is for completed clips; it does not define a saved original that has only passed upload checks.

Desktop: project title and Back to projects, then a wide source/status card beside a compact saved-date/size/duration summary. Phone: the same information in a deliberate single column, status/source first, metadata second, full-width primary/back actions above separate bottom navigation. Both themes use shared markup and tokens.

Four detail states:

- **Checking:** upload is saved; status says the user may return from Projects. No made-up percent/ETA. This promise may ship only with a durable server-owned check that survives leaving the page.
- **Video checked:** actual trusted probe duration/size, clear statement that processing has not started, navigation back to Projects. No disabled/fake platform, generation or clip-review control. Those controls follow their assigned tasks.
- **Rejected:** concrete reason (illustrated over90minutes) and Upload another video. Original invalid bytes must not become a ready source. Server-provided rejection codes drive actual copy.
- **Unconfirmed:** do not offer a blind paid retry. Explain that the check could not be confirmed and provide Contact support. A separate retry may be exposed only when the server proves no prior execution started or the provider receipt safely resolves it.

Supplement the approved project-list row statuses so **Video checked** cannot be mistaken for **Clips ready**. A checking/rejected/unconfirmed project remains visible to its owner with the same server-confirmed state on every device. Neutral not-found/session/connection states reuse approved2.18 patterns.

No new visual direction, source video player, public media URL, rename/delete dialog, credit hold, purchase, rights checkbox or processing launch is introduced. No invented retention date: show actual configured expiry only when the relevant record exists. Synthetic gallery data/dates/size are tooling, not product truth. Contact support uses the already configured support address; no email is sent by this packet.

Review: five states including list clarification × desktop1440/phone390 × light/dark. No service/provider request. Task3.6 runtime work remains pending design approval and finalization/probe/Project lifecycle implementation. Task1ITERATE/Tasks4–6gate/deferredphysicaliPhone unchanged.
