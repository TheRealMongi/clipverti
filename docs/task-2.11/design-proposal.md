# Task 2.11 — app-shell and identity proposal

Design only, before Task 2.12 implementation. References: PRD Section 6; design-spec Sections 4.5, 5, 7 and 10; owner-confirmed option B; both root Stitch folders; approved Task 2.10 component styling. The screenshots use example identity/balance data, not live account information.

## Desktop

A fixed 56 px top bar contains the Clipverti mark/wordmark, New project and Projects navigation, a balance chip, Buy credits and a 44 px account trigger. Content stays centred within the reference's approximately 1152 px rail. The active navigation item has a raised neutral surface and stronger text. Presets is omitted because it is not a version-one destination. There is no sidebar.

The account dropdown contains account settings, a labelled Light/Dark/System radio group and Sign out. It stays within viewport gutters, closes with Escape and returns focus in implementation. This makes theme selection available throughout the signed-in workspace without adding another permanent header control. Existing login remains outside the authenticated workspace shell.

Page-specific actions use an optional docked bar at the bottom of the content rail, 24 px above the viewport edge. Pages without a contextual action omit it. The example disabled Generate clips action illustrates placement only; it does not approve the final upload/platform flow or enable processing.

## Mobile and tablet

Below 1024 px, a compact top bar carries the brand and a noninteractive balance chip. Four bottom destinations—New, Projects, Credits and Account—stay reachable by thumb. Visible labels accompany the icons; New has the accessible name New project. The active destination uses a tinted shape and stronger text, not colour alone. Targets are at least 48 px high.

The bottom bar reserves the home-indicator inset; the top bar respects the notch inset. The design preview simulates 24 px top and 20 px bottom safe areas on phones. Implementation must read actual environment insets, not copy those simulated values. Tablets use the same bottom navigation with wider content rails.

A page-action bar sits 8 px above the bottom navigation. Content reserves enough space to scroll its last control above both bars. Account has no contextual Generate bar. Text-entry screens should move persistent bars out of the way while the software keyboard is open, keep the focused field visible, and restore navigation after dismissal; real-device checks remain Task 2.17.

Account navigates to the existing account-settings surface. Its Appearance control reuses the approved dropdown. The account preview retains the approved deletion/retained-confirmation disclosure and adds a reachable Sign out action. These placements integrate existing features; they do not change deletion behaviour.

## Identity

The proposed mark combines an open C-shaped frame with three vertically stacked clip segments. It suggests Clipverti's initial and a vertical clip, replacing the old reference identity. A single blue tile with white geometry stays readable at small sizes; the wordmark uses the approved Inter family and restrained weight/spacing. Both light and dark wordmark previews, small-size samples and a circular-crop study are supplied.

Final favicon/PWA sizes, maskable exports and manifest wiring remain Task 2.13. The vector geometry is the source; UI icons remain lucide-react.

## States and scope

The 60-credit balance and you@example.com are illustrative. Implementation must render actual data. While balance is loading, use a neutral placeholder; if unavailable, show Credits rather than inventing a zero balance. A real zero shows 0 credits. Account uses the existing session-derived identity and a neutral avatar fallback. Errors, sign-out failure and temporary navigation/loading states need plain-language feedback; no fake operational indicator is included.

The example content reuses Task 2.10's step/picker foundations to assess shell spacing. Final upload/platform layout and the one-screen/two-step mobile decision remain Task 3.1. The shell supports either. Billing/checkout and processing are not being built or approved here. Task 4–6 quality gates remain in force.

Implementation should use shadcn Button, Badge, Avatar and DropdownMenu for standard controls; the mobile bottom bar is the permitted custom navigation. Include a skip-to-content link, visible focus, correct active-route semantics, labels and menu radio state. Both themes use the same components and semantic tokens.

Owner review covers four main shell variants, desktop account-menu details, mobile account/appearance views, the proposed mark/wordmark, and the safe-area/action-bar arrangement. No application UI, navigation endpoints, backend resources or deployment will change before design approval.

## Conditional approval fulfilled

The owner approved the shell/identity conditionally on breaking the upright into two or three stacked parts to avoid reading CI. Compared both counts at16/24/32/48px and on both surfaces; selected three segments with8-unit gaps, preserving all other geometry and shell layouts. The condition is fulfilled. icon-comparison.png retains both studies; the primary mark, wordmarks and shell captures now use three segments.
