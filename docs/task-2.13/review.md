# Task 2.13 design review

Task2.12 is complete with owner approval. Owner approved the designs; implementation and local verification are now complete. See completion-review.md for the final approval request.

The proposal adds an optional install card in account settings, desktop browser instructions/mobile bottom-sheet guidance, a private-data-free offline fallback, a quiet update notice, and installation-ready variants of the approved three-part mark. It uses the existing blue/neutral surfaces, Inter and rounded controls. Native installer availability/dismissal and already-installed state are handled honestly; no notification prompt, forced reload or offline-processing claim is included.

| Surface | Desktop light | Desktop dark | Mobile light | Mobile dark |
| --- | --- | --- | --- | --- |
| Install offer | [View](offer-desktop-light.png) | [View](offer-desktop-dark.png) | [View](offer-mobile-light.png) | [View](offer-mobile-dark.png) |
| Instructions | [View](instructions-desktop-light.png) | [View](instructions-desktop-dark.png) | [View](instructions-mobile-light.png) | [View](instructions-mobile-dark.png) |
| Offline | [View](offline-desktop-light.png) | [View](offline-desktop-dark.png) | [View](offline-mobile-light.png) | [View](offline-mobile-dark.png) |
| Install error | [View](error-desktop-light.png) | [View](error-desktop-dark.png) | [View](error-mobile-light.png) | [View](error-mobile-dark.png) |
| Update notice | [View](update-desktop-light.png) | [View](update-desktop-dark.png) | [View](update-mobile-light.png) | [View](update-mobile-dark.png) |

Additional Android [offer](offer-android-light.png)/[instructions](instructions-android-dark.png) and [icon board](icon-board.png). [Full proposal](design-proposal.md) contains state/behaviour rules, source notes, cache boundaries and the implementation/verification plan. [HTML preview](install-preview.html) accepts theme=light/dark, mode=offer/instructions/offline/error/update and platform=ios/android.

24 design captures pass checks for horizontal overflow, loaded Inter and minimum44px targets (new actions48px). Instruction surfaces fit the intended viewport. Additional320/768/1024px overflow checks pass. These are static-design checks, not functional PWA/install tests or physical-device certification. Chrome DevTools inspected the preview; its screenshot path was denied by the connector, so the owner-requested Playwright fallback captured the matrix in isolated contexts that were closed afterwards. No local server was needed.

Account context above the install card is abbreviated for review; existing sign-out/deletion/retention controls remain in implementation. Layout changes to those already-approved controls are not proposed. All final interface copy will use en.ts, standard controls will compose the installed shadcn primitives, and mobile Drawer will use autoFocus with focus/Escape checks.

The owner-approved icon diagnostic correction passed; artwork stayed unchanged. Final implementation evidence is in completion-review.md/verification.json.

Design approval was received. Owner approved completion of the verified implementation on2026-12-11. Task2.13 is checked complete. No deployment or paid/external service action is included. Task1ITERATE and Tasks4–6gate remain.
