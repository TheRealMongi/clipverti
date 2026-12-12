# Task 3.1 — Upload and platform selection

Status: owner-approved on 2026-12-11; not yet implemented in product routes. Task 2.18 designs are approved. Task 2.17 real iPhone testing is explicitly deferred by the owner, not passed. Task 1 remains ITERATE; this packet grants no authority for Tasks 4–6.

## Proposed flow decision

Desktop combines upload and platform selection on one working screen, with the source/captions on the left and platform cards/rights on the right. This keeps the reference's combined flow while giving each section readable width. Platform choices are visible but disabled until upload/probe succeeds. A fixed action bar displays the next requirement or real project cost/balance.

Mobile uses two separate steps. First: choose/upload/check the video and optionally add English captions. Second: choose platforms and confirm rights. A Back to video action preserves the uploaded source and all selections in the eventual product. Step 1 ends with Choose platforms; Step 2 ends with Generate clips. The action bar sits above the separate bottom tabs and safe-area inset. This keeps the long platform list and rights confirmation out of the upload screen and reduces competing actions.

No extra confirmation modal is proposed for Generate: the visible project summary, balance, selected destinations and explicit unticked rights confirmation make the action reviewable. The server must independently authorize and validate all prerequisites before starting.

## PRD and component mapping

| Requirement | Design |
| --- | --- |
| 5: desktop drag/drop, phone files/gallery | Existing custom DropzoneShell composed with shadcn Button; native picker on phone. No URL import. |
| 6–7: resumable upload | Plain-language uploading / connection-waiting states with Progress and Alert. No percentage, codec or invented ETA. |
| 8: reject unusable/oversized/overlong | Separate type, size and duration Alert states beside the file picker, with a clear replacement action. |
| 9: keep page open | Reminder while upload is active. Wake lock is an implementation improvement where supported, never a promise of mobile background upload. |
| 10–11: saved project | Completed/check-passed source summary; later stage restores it from the signed-in user's project. |
| 12–13: six platforms | Label cards containing real Checkbox controls for TikTok, Instagram Reels, Facebook, YouTube Shorts, X, LinkedIn. No Switch or unsupported safe-zone claim. |
| 14–15: automatic defaults, closed Advanced | Automatic settings by default. Desktop Dialog; mobile Drawer. Optional duration bounds and requested clip count use Label/Input. No hook sensitivity or virality control. |
| 47: cost and balance | Summary before Generate. Disabled during unavailable/loading balance. Insufficient state shows 32 needed,28 available,4 short; Buy credits leads to approved Task2.18 recovery. |
| 61: rights | Checkbox starts unticked. Generate requires a valid saved video, at least one platform, explicit rights, verified affordable cost and no pending validation. Server records user/project/time/wording version before any processing. |
| 62: supplied captions | Optional visible English .srt row on the source step. An unreadable file produces an actionable notice and falls back to generated captions without a pricing-discount claim. |
| 63–64: copy/themes | No accuracy/virality/fixed clip-count promise or technical status labels; same structure with semantic Light/Dark tokens. |

Uses existing Card, Badge, Button, Input, Label, Checkbox, Alert, Progress, Dialog and Drawer components, shared desktop/mobile shells, segmented StepIndicator and current focus/clearance behavior. Only design-harness files are new; no production controls changed. Platform monograms are textual labels, not imported brand-icon assets.

## Values and implementation boundaries

The 5GB/90-minute limits and MP4/MOV format hint use the PRD/design-spec starting values; actual upload/probe configuration must provide the authoritative values. Native file selection alone cannot prove a video is valid. Later media probing must verify actual contents, duration and supported formats. Supporting other file types requires an explicit supported-format decision, not simply widening the picker hint.

20–90 seconds is the current proposed clip range. The illustrated custom count10 is a request, not a guarantee; automatic remains selected until a user opts in. Production inputs validate integers, range order and supported configuration bounds, with inline messages that explain invalid values and disable Done until corrected. Advanced settings are project-specific in this proposal, not an invisible global preference. A setting must survive Back/Next and dialog reopening; replacing the source resets rights and revalidates dependent options.

One credit/source minute and the synthetic32-minute cost illustrate the approved cost model. Non-integer duration billing/rounding, exact credit holds, debit timing, caption-file discounts and trial entitlements are not silently decided by the design. Read real cost and available balance from authoritative endpoints. Account isolation and deleting-account guards apply to every future route. Repeated Generate clicks cannot duplicate a job or credit hold.

Source7-day/clip30-day copy follows the current PRD defaults; production reads configured retention and actual expiry dates and must preserve separately retained rights confirmations. It must not imply account deletion erases the separate archive. All legal wording remains subject to the required lawyer review.

Platform lengths, ratios and safe areas are deliberately not fabricated here. Task3.7 must verify platform rules and populate configuration; Task3.8 renders those configured recommendations consistently on all cards. The design reserves secondary text space for them. No external platform/API request is needed for the visual design packet.

## State and recovery coverage

Thirteen review states: empty, uploading, interrupted connection, checking file, ready source, platform selection, invalid format, invalid size, invalid duration, caption error, balance loading, balance unavailable, insufficient credits. The review index exposes these synthetic states; it is not product UI. Choosing a local file in the mockup changes only an illustrative state and sends no data. Preview completed state is tooling and will not ship. Caption selection is similarly simulated. Navigation links point to the approved Task2.18 gallery rather than customer routes.

On interrupted connection, automatically resume from acknowledged parts once connection returns and keep the page-open reminder. A resumed upload must never restart at zero or create another project. A reload restores the project/upload identity and explains if the original local file must be selected again. Selecting a replacement file is deliberate and resets rights. A rejected file cannot reach Generate. A caption failure does not reject the valid video; users can try another caption file or continue with generated captions. Dropped/replaced files must retain no unrelated stale error.

Initial platform selection is empty, with Choose at least one platform guidance; quality settings remain automatic. Card labels are click/tap targets. The final action summary prioritizes the missing requirement, and then shows cost/balance when all are satisfied. The insufficient-credit path cannot start processing and returns the user to the saved project after purchase for a deliberate Generate action.

Accessibility at implementation: announce upload/probe transitions with polite live status, errors with the appropriate alert, label progress without percentages, focus validation errors deliberately without stealing focus on background updates, and keep keyboard focus above docked bars. Dialog/Drawer use the existing primitives for trapping, Escape and focus return; modal controls stay reachable with a small viewport or keyboard. No touch target below44px for essential actions. Respect reduced motion.

## Evidence and review

Local Vite design build passed. Rendered13 states at1440px desktop and390px phone in Light/Dark:52 successful cases, correct themes, local Inter loaded, no horizontal overflow or JS errors, visible content actions at least44px. Four additional interaction/overlay checks confirm initially disabled Generate, disabled without rights after choosing a platform, enabled only after confirming rights, and Advanced within viewport width. These are design checks, not proof of backend upload/job/billing functionality or real iPhone compatibility.

Inspected desktop Light upload, mobile Dark platforms, mobile Light ready and mobile Dark Advanced renders. Full-page images retain fixed navigation at the captured viewport position; use the live gallery to review scrolling and modal presentation. No extra full-suite/native build or service call is warranted because production source is unchanged.

Review at http://192.168.18.32:8790/ on laptop and phone. Use Review all upload states near the bottom and View other theme; Advanced is available after the ready/platform stage. Existing Task2.18 gallery remains on8789. Approval sought: combined desktop layout, two-step mobile flow, associated states and project-specific Advanced settings. Owner approved Task3.1 layouts, states and two-step mobile flow on 2026-12-11. Task3.2 is next.
