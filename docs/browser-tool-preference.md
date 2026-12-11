# Browser tool preference

Owner instruction,2026-12-10: “always use playwright as a fallback for chrome devtools”.

Use Chrome DevTools when available. If unavailable or failing, use the connected Playwright tools; if those are unavailable, use installed Playwright CLI. Preserve existing upload/API/spending/account boundaries, use isolated test sessions, and do not replace the fallback with raw Chrome subprocess launches. If Playwright is unavailable or blocked, explain the concrete limitation.
