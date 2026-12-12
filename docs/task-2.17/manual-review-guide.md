# Task2.17 physical-device review

Status: Android Xiaomi Redmi Note15 and a Linux laptop (possibly Debian), owner-reported. Browser names/versions pending. No physical pass is inferred from these names or previous emulation. iPhone unavailable/pending.

Use the same Wi-Fi/LAN as the development machine. Shell fixture: `http://192.168.18.32:8788/`. It contains only synthetic content and compiled public assets, without source-tree access or an API. It uses the real shared shell/theme components. It is not the installed HTTPS app. The temporary server must remain running while reviewing; its tracked session is recorded in verification.json. Sign out changes fixture state only; reload restores it. Use sample content and cancel any file picker without selecting personal media.

## Android — guide one step at a time

1. Open the fixture on the real phone. Record browser name/version if known. Confirm the page loads, four bottom tabs are visible/reachable and content fits the width. Record exact failures rather than assuming pass.
2. Tap Account; open Appearance, choose Light and reload. Inspect header/menu/text/buttons and lower tabs for clipping or unreadable content. Repeat Dark and reload. Record both explicitly.
3. Select System; change the phone's system appearance if practical and return to the fixture. Check that it follows and avoids a wrong-theme flash when reloading. Do not infer this from just selecting System.
4. On New, tap Local draft title and enter a short sample. With software keyboard open, check that editing is visible and fixed tabs/actions do not cover it; dismiss keyboard and verify bars return. Scroll to Last content control, tap it and check it can be reached above fixed actions.
5. Rotate portrait→landscape→portrait. Check side gutters, notch/home-indicator clearance, menu reachability and absence of horizontal clipping in both themes. Note screen/navigation mode if a problem depends on it.
6. Separate HTTPS app check: open `https://clipverti-web-preview.sandiledlmn.workers.dev/login`. Use the normal Google sign-in if account/install controls are needed; no assistant-sent email/test code is required. Inspect the current login/account layout in both themes. Open install guidance; record whether the browser offers installation. If the owner installs it, launch the actual app icon and record full-screen/startup/browser-chrome behaviour. Do not use the HTTP fixture to judge installability.

## Real laptop

1. Open the fixture in its actual browser and record OS/browser, screen size if known. Confirm desktop top navigation and account menu, then every destination with the sample content.
2. Test Light and Dark with reload; select System and verify against the laptop's actual OS appearance. Check legibility, menu placement and no horizontal clipping.
3. Reload; press Tab once to expose Skip to content, then Enter to reach main. Use keyboard to open menus, move with arrows/Home/End and close with Escape; verify visible focus and return. Tab through the sample title/last content control and check fixed chrome does not obscure focus.
4. Resize the actual browser window across the desktop/mobile breakpoint; keep the sample title entered and confirm one content instance, readable controls and reachable last control. This is an actual window test, not proof of a phone.
5. Check the HTTPS preview app and, if supported/desired, actual installed-app launch in both themes. Installation behaviour is device/browser-specific; record the observed outcome without claiming unsupported options exist.

## iPhone

Keep pending until a real iPhone/Safari is available. It needs the same shell/appearance/keyboard/orientation/safe-area checks, plus actual HTTPS Add to Home Screen and installed launch. A simulator/user-agent does not fulfil this row. A changed scope requires a separate written owner decision with reason under the PRD; none has been made.

After each owner response, record device/theme/browser/step, pass/fail and exact observation in physical-results.json. Preserve supplied screenshots as evidence where available. Investigate reported issues before completion. Shut down only the owned temporary server once physical review ends. Task2.17 remains unchecked;2.18 waits for dependency resolution. Full original objective and Task1ITERATE/Tasks4–6gate remain.
