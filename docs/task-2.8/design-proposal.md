# Task2.8 account deletion — desktop/mobile design proposal

PRDReq4 and design spec AlertDialog requirement. Preserve approved Clipverti typography/tokens/themes and use shadcn controls. No app-shell navigation invented ahead of2.11.

Entry: add "Account settings" link to the actual signed-in confirmation screen. Account page shows the real signed-in email, a back link and a clearly separated deletion section. Desktop uses existing two-column account/description layout with a constrained card; mobile uses one scrolling column and safe-area padding.

Delete confirmation: shadcn AlertDialog, centred on desktop and phone-width-safe on mobile, labelled "Delete your account?". Explain projects, videos, clips and remaining credits are permanently removed; this cannot be undone. If owner approves the interim archive, disclose "Upload-rights confirmations are kept separately while we finalise our retention policy." Do not claim all data disappears. Ask the user to type DELETE; server verifies confirmation too. Cancel is the initial focus, destructive confirmation disabled until exact input; Escape closes before submission. Controls at least48px, visible focus and accessible field/error/live status.

Progress: disable duplicate confirmation and show "Deleting your account…" only while deletion is actually underway. Never show success until media cleanup and database completion are confirmed. A retryable failure says deletion is unfinished and offers continuation; no false completion. Success clears authentication and shows "Your account has been deleted" with a sign-in action. No extra email sends planned.

Both light/dark and desktop/mobile confirmation variants in account-delete-design.svg. No UI code before owner approval. Retention copy is conditional on the separate owner decision. Backend plan must handle partial storage failures/retries and prevent new work/writes while deletion runs; later upload/processing routes must honor account deletion state.
