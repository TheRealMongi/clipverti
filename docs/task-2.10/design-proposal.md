# Task 2.10 revised component designs — version 2

Revised on2026-12-11 after owner asked to reconsider both stitch_bold_creative_landing_page_dark/light folders. The first boards were too generic and treated the components as separate boxes. Version2 uses the references' visual hierarchy and coherent creator-workspace feel while retaining owner-confirmed optionB.

## What changed

- Three-step indicator is now a compact segmented track. The active segment has a raised surface and blue numbered marker, as in the screenshots. Future steps are readable neutral segments. Desktop uses one horizontal row; phone uses three equal columns with wrapped labels. No decorative green operational-status dot.
- Dropzone is the main visual anchor: spacious dashed boundary, inset blue upload icon, clear heading, supporting sentence and prominent capsule Choose a video action. Desktop supports drag language; mobile has a full-width picker and library/files wording. There is no upload call in this design artifact.
- Checkbox cards use an inset icon tile, concise title, secondary description and a real checkbox position. The selected card has a blue boundary and subtle tint. Whole-card target and keyboard focus remain requirements. These generic examples do not choose future platform defaults or implement platform settings.
- Neutral surfaces have clearer hierarchy: solid white cards and soft shadows on light; layered dark surfaces and fine borders on dark. Status chips use restrained tinted surfaces instead of large solid colour blocks. Blue fills and text keep the approved contrast corrections; no gradient/serif identity change.
- Theme trigger combines a monitor icon, Appearance label and desktop System value. The radio menu shows icons, selected check and neutral focus fill;48px rows, viewport gutters, keyboard navigation, Escape and focus return. Phone keeps the labelled48px trigger but omits the extra value to reduce crowding. Open-menu crops are supplied separately so the main composition remains visible.

Main references: design-desktop-light.png, design-desktop-dark.png, design-mobile-light.png, design-mobile-dark.png. Menu details: design-menu-desktop-light.png, design-menu-desktop-dark.png, design-menu-mobile-light.png, design-menu-mobile-dark.png. Previous boards preserved under design-v1/.

## Interactions and implementation boundary

Default System; remember theme choice, follow device changes when System is selected, synchronize tabs, handle storage denial and set theme before first paint. Use the same reusable Appearance control on login/account, without adding the future app-shell navigation.

Step indicator is semantic ordered progress, not new clickable navigation. CheckboxCard composes shadcn Label/Checkbox. DropzoneShell composes primitives and browser drag/file input callbacks, with idle/dragging/disabled/busy/error states; actual upload, validation limits, rights records, resumability and processing remain scheduled tasks. Local component verification must cover focus/hover/keyboard and all standard controls in both themes; modal focus/Escape/focus-return checks included.

These are styled component studies, not the final full upload screen or an implemented product flow. Generic sample copy describes the component examples. Full app-shell design is Task2.11 and final upload/platform screen design Task3.1. No historical reference claims, old brand, hard-coded platform rules or Tailwind CDN copied. Inter and icons load locally; production uses the installed shadcn/Radix/lucide stack and semantic tokens.

Owner approval is pending for all four revised device/theme variants and the menu details. No production UI code, dependency installation, emails, uploads, paid usage or deployment changed during this design revision.
