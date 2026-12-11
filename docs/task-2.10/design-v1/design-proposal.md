# Task 2.10 design addition — review before implementation

Option B continues unchanged: neutral surfaces, blue actions, self-hosted Inter and existing light/dark semantic tokens. Reference artifacts design-desktop-light.png, design-desktop-dark.png, design-mobile-light.png, design-mobile-dark.png and design-preview.html.

Theme control: a48px rounded Appearance trigger in the existing header, showing the remembered choice. Open a shadcn DropdownMenu aligned to its trigger, with a labelled radio group containing Light, Dark, System. Current choice uses a check mark; current keyboard item has a neutral focus fill. Escape closes and returns focus. On mobile, keep the menu inside viewport gutters and use48px rows. Default System; choice persists and responds to device/cross-tab changes. Do not announce theme in marketing text. Use the same reusable control on account settings, without adding navigation or an account avatar shell yet.

Step indicator: ordered list with Upload, Pick platforms, Review and download. Current step uses the blue fill; completed has a check and forthcoming uses neutral surface/text. Desktop displays full labels on one row; mobile wraps each label inside equal-width columns, never horizontal scroll. Presentational current-step feedback, not new navigation.

Checkbox card: shadcn Checkbox inside a Label card, visible48px-or-larger target, selected border and check plus text/description, keyboard Space toggle and focus ring. The board shows generic component states, not platform defaults. Never use a switch for platform selection.

Dropzone shell: desktop dashed-border region with Choose a video button and optional drag instruction; mobile compact picker without drag instruction. Shell states idle, dragging, disabled/busy and validation message; keyboard picker remains available and focus visible. This task builds reusable interaction plumbing only. Source-size validation, resuming, rights records and actual upload/processing stay in their scheduled tasks.

Standard primitives follow design-spec4.4/4.5:12px surfaces, fully rounded buttons/badges, switch-off neutral fill, semantic status colours and readable focus/hover/error states. Modal surfaces fit phone height and scroll internally. Cancel initially focused in destructive confirmations; no real destructive action in component verification. Accessibility and both themes checked locally before completion.

This board is a design artifact, not a proposed full upload screen, app shell or new public route. Approval covers all four device/theme variants and the component interactions described above. No production deployment, email, external upload or paid usage is proposed.
