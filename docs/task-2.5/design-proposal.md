# Task 2.5 sign-in design proposal — awaiting approval

Reference: PRD Req1; design spec optionB, §§3–4, accessibility§10. Board: login-design.svg (desktop/mobile in both themes). This is a design artifact, not application UI code. Wordmark text only until brand assets are approved. No claim about AI quality, processing speed or pricing.

Desktop: 56px brand header; constrained central workspace with short introduction on the left and a 340–400px sign-in card on the right. Mobile: brand header, single full-width form with 24px margins, no promotional column or app navigation before sign-in, safe-area padding; form scrolls above the keyboard. No bottom-docked submit action obscured by keyboard. Both designs use semantic optionB tokens, Inter, corrected contrast fills, 48px controls and visible focus.

Step1: “Welcome to Clipverti”, “Sign in or create your account.” Label “Email address”; email keyboard/autocomplete=email. Button “Email me a sign-in code”. Helper “No password needed.” No terms acceptance checkbox or marketing opt-in invented. Help/Privacy/Terms links must resolve to real approved destinations before shipping; the board does not authorise dead links.

Step2 uses the same device-specific layout: “Check your email”; destination address visible only to the user who entered it; “Enter the six-digit code we sent you.” InputOTP with one-time-code autocomplete, paste support, numeric keyboard. Explicit “Continue” button instead of automatic submission; “Use a different email” and “Send another code” after a visible60s cooldown. Back/change-email clears code state. Code expires after10min (proposed security setting). No Google button until Task2.6 is implemented.

States: invalid email inline linked to input; sending/pending button text; provider/network failure with retry; generic request response that does not disclose account existence; wrong/expired code with accessible error; rate-limit message showing retry time; success redirects only to an allowed app-relative return path. Pending disables repeat actions but keeps status announced. Avoid trapping focus after errors; move focus to code input on transition. Live region for send/verify result, no per-second countdown announcements. Screen reader labels, 44px minimum secondary touch targets, keyboard navigation/reduced motion checked during implementation.

Implementation mapping: shadcn Input, Label, Button, InputOTP, Alert and Card; English copy through src/lib/i18n/en.ts. Requires the shared theme/token/control setup scheduled in Tasks2.9–2.10; no hand-built replacement controls. Resolve those dependencies before login UI implementation. Follow system theme without flashing. Both entry and code states retain the same styling in the four board variants.

Owner approval required for desktop/mobile layout and both states before application UI code under dev-prompt.md. No UI implementation or design approval claimed here.
