# Task 2.15 — accessibility baseline

PRD7.4 proposed WCAG2.2AA baseline; design-spec10/3.2; dependencies2.9–2.14 owner-complete. Preserve approved desktop/mobile layouts, tokens and Inter/lucide/shadcn controls. No new screen or visual direction. Apply existing frontend-design guidance only within that product spec.

Audit current native login/account/deletion/install UI plus reusable shell and shared controls. Reuse existing successful evidence rather than repeat full component suites. Fix identified gaps: appearance choice names must include the displayed selection, keyboard focus needs a solid contrast-safe outline beyond translucent vendor rings, and focused shell controls need scroll clearance from fixed chrome. Keep strings in the typed catalog. Check reduced motion.

Add a reusable token contrast guard and document requirements for future screens. Browser validation covers desktop1440/phone390 (plus320 reflow) light/dark, keyboard-only skip/menu/focus/escape/return and modal trap, accessible names/labels/descriptions/live statuses, computed text/focus contrast, targets and reduced motion. Native APIs are intercepted locally; no real POST/account/delete/email/upload/provider action. Baseline is not full WCAG certification or physical screen-reader/device testing; real devices remain2.17 and future designed screens2.18. Owner approval before task completion. Preserve full dev-prompt objective/Task1ITERATE/Tasks4–6gate.

Sources checked2026-12-11: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html (normal text4.5,large3); https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html (focus not wholly hidden); https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html (accessible name includes visible label).
