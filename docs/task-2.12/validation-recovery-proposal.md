# Task 2.12 — first static-check recovery

The owner’s icon condition has been fulfilled with three stacked segments. Task 2.11 is complete; Task 2.12 remains incomplete.

The first `biome check --write` formatted/organized the new shell files but exited 1 with three errors and one warning:

- CreditChip: aria-label is unsupported on an unnamed generic div. Add role="status" to the existing live balance container so its unavailable explanation has valid semantics.
- ResponsiveShell: replace the action-bar div with a labelled section; change its ref type to HTMLElement and remove redundant role="region".
- ResponsiveShell: explicitly guard the ResizeObserver effect with `if (!hasActions) return;`. Keep hasActions as a dependency so an action slot added after mount is measured correctly.
- Brand: add a narrow lint annotation explaining that the fixed-size local vector is served directly; raster image optimization provides no benefit for this SVG. Keep explicit dimensions and decorative empty alt; the parent link already names Clipverti home.

No new dependencies, endpoints, uploads, provider requests, deployment, billing or authorization changes. After approval: apply these corrections, rerun static checks, then continue local shell tests/build/browser validation. No failed provider trial or external request is involved.

Task 2.12 will still require owner completion approval. Task 1's ITERATE decision and Tasks 4–6 gate remain unchanged.

## Wider lint follow-up

The four approved source corrections now pass their focused check. All147 tests, workspace typecheck and formatting pass. The whole-workspace lint check additionally scans the served SVG asset and reports `lint/a11y/noSvgWithoutTitle` at apps/web/public/brand/clipverti-mark.svg:1.

Prepared correction: add `<title>Clipverti</title>` immediately after the SVG opening tag in that served asset. This adds standalone accessible metadata only; geometry, colours, icon segmentation, dimensions and the decorative use inside the named brand link remain unchanged. Then resume the existing local validation plan. No dependency, deployment or external-call change.
