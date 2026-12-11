# Shared component usage

Use installed ui primitives by composition, cn for class names, lucide icons and semantic tokens. Keep each copied-file annotation when updating through the registry; do not overwrite styled files blindly. Required29primitives plus transitive Toggle are inventoried. Form came through the explicit official Tailwind4/Radix registry entry because the current named form entry returns no source.

Wrap application content with the shared ThemeProvider and TooltipProvider (already in layout). Use ThemeToggle on login/account; useAppearance gives choice, resolved and choose. The native head script must remain a direct inline script of the trusted constant; wrapping it in Next Script reintroduced a wrong-theme first paint under delayed loading. Never interpolate user data into it.

For Sonner, compose the copied Toaster with `theme={resolved}` from useAppearance, as the verification gallery does. The registry source references next-themes; the application uses its own shared controller, so application compositions must pass the resolved choice. Configure translated visible/accessible messages at the caller. Keep captions and errors in en.ts when wiring feature screens.

Use `<Drawer autoFocus>` in modal compositions (drawer-usage.md). Provide titles/descriptions, a visible close action, appropriate initial focus and large labelled touch areas. Compose small checkbox/radio/switch primitives with full-size labels/cards; use44–48px touch targets for actual actions/menu rows. The gallery verifies these application compositions. This is not a claim that every raw primitive has a48px intrinsic box.

StepIndicator is semantic ordered progress; CheckboxCard is a controlled labelled option; DropzoneShell emits selected/dropped files and handles drag/disabled/busy/error presentation. Their callbacks do not authorize upload or processing. Server media validation, resumability, rights records and processing remain scheduled tasks. Do not show the local verification gallery as a product route.

Real-device testing and the broader accessibility baseline remain Tasks2.17/2.15. The four gallery variants and six native app variants are browser viewport checks, not physical-device results. No whole-app WCAG certification is asserted.
