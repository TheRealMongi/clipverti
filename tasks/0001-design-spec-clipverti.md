# Design Spec: Clipverti

**Status:** Draft v1.2 (renamed to Clipverti; components built with shadcn/ui) · **Date:** 2026-10-14 · **Companion to:** `/tasks/0001-prd-clipverti.md`

**How to use this document.** The PRD says what the product does. This spec says how it looks and behaves. The reference files in `/tasks/design/` are examples, not production code. Where they disagree, the PRD wins, then this spec, then the reference files.

---

## 1. Reference files

| File | What it is | How to use it |
| --- | --- | --- |
| `design/DESIGN.md` | A design system: colours, typography, spacing, shapes, components. **Dark only** | Source of tokens if option A is chosen (Section 2) |
| `design/dark/screen.png`, `design/dark/code.html` | The New Project screen in dark mode (desktop, 1280 px wide) | Layout reference and dark colours |
| `design/light/screen.png`, `design/light/code.html` | The same screen in light mode | Light colours |

**What changed between the dark and light versions.** Structure and copy are identical, apart from one phrase: the LinkedIn card says "dark banner frame" in dark mode and "clean banner frame" in light mode. Only colours, borders, and shadows differ. Copy must never mention a theme.

**The two code files cannot be merged.** Each bakes its colours into the markup. They set `darkMode: "class"` but use no `dark:` variants, so there is no theme switching in either. Production needs one set of components driven by semantic tokens (Section 3).

**Brand.** The product is **Clipverti** (one word, domain clipverti.com). The reference files were drawn before the name was chosen. Their logo uses the old working name, "Vertical Studio". Replace the logo, and any page title, footer, or copy that uses the old name (Section 9, item 11).

**Coverage.** One screen, desktop only, in two themes. There are no mobile designs, and no designs for review, processing, credits, login, or the project list (Section 6).

---

## 2. Decision needed: visual direction (D1)

`DESIGN.md` and the two screens describe different looks. `DESIGN.md` is a dark canvas with a cobalt, magenta, and coral gradient, serif headlines (Newsreader), and Hanken Grotesk. Both screens are Apple-style: Inter (with system fonts first), one blue accent, grey surfaces, and iOS-style switches. Even the colour names in the code are `apple-blue`, `apple-green`, and so on.

| | **A. DESIGN.md identity** | **B. The two screens (Apple-style)** |
| --- | --- | --- |
| Look | Obsidian canvas, tricolour gradient button, serif headlines | Near-black or light grey canvas, one blue accent, calm and simple |
| Dark mode | Supplied | Supplied |
| Light mode | **Not supplied.** A light palette would have to be designed | Supplied |
| Strengths | Complete token document; distinctive | Both themes designed; it is what you have been iterating on |
| Weaknesses | Gradient text and buttons need contrast care; two web fonts; no light mode | Ad hoc colours in a prototype; Apple and macOS cues (colour names, "macOS" copy, iOS-style switches) feel foreign on Android and Windows |

**Recommendation: B**, with the Apple-specific cues removed. This **reverses my earlier recommendation of A**, which I made before the light-mode screen existed. Now only B has both themes designed. Keep B's colours and layout, and:

- rename the colour tokens (no `apple-` names) and remove "macOS" wording;
- replace the iOS-style switch with checkbox cards (Section 9);
- keep the font stack as is. It already puts system fonts first and falls back to Inter, which suits Android and Windows;
- build every control with shadcn/ui and style it with the tokens in Section 3 (Section 4.4).

If you prefer A's gradient identity, say so, and a light palette needs designing first.

**Until you confirm, build to B.**

**If A is chosen,** note two inconsistencies inside `DESIGN.md`. Use the prose values: primary is `#2B59FF` (the front matter calls that `primary-container` and sets `primary` to `#B9C3FF`, which is for accent text on dark), and the canvas is `#0D0E12` (the front matter says `#121317`).

---

## 3. Themes: light and dark (Req 64)

- **Both themes ship in version 1.** Follow the device setting by default, with a switch in the account menu that remembers the choice.
- **One set of components, semantic tokens.** Components use names like `canvas`, `surface`, `text`, and `border`, never raw colours. The `dark` class on the root element (the shadcn/ui convention) swaps the values. The light values sit on `:root` and the dark values on `.dark`. Never build separate dark and light screens.
- **No flash.** Set the theme before the page first paints.
- **Check every screen in both themes**, including contrast, borders, shadows, and images.
- **Surfaces differ by theme.** Dark uses translucent grey cards with blur. Light uses solid white cards with a fine border and a soft shadow.

### 3.1 Semantic tokens for option B

Values come from the two reference files.

| Token | Dark | Light |
| --- | --- | --- |
| `canvas` | `#000000` | `#F2F2F7` |
| `surface` (cards) | `#1C1C1E` (60–75% with blur) | `#FFFFFF` |
| `text` | `#F5F5F7` | `#1C1C1E` |
| `text-secondary` | white at 60% | `#636366` |
| `text-muted` | white at 40–50% | `#8E8E93` |
| `border` | white at 10% | black at 8% |
| `accent` | `#0A84FF` | `#007AFF` |
| `accent-hover` | `#0071E3` | `#0062CC` |
| `success` | `#30D158` | `#34C759` |
| `warning` | `#FF9F0A` | `#FF9500` |
| `danger` | `#FF453A` | `#FF3B30` |
| `switch-off` | `#39393D` | `#E5E5EA` |
| Neutral scale (6 steps) | `#8E8E93`, `#636366`, `#48484A`, `#3A3A3C`, `#2C2C2E`, `#1C1C1E` | `#8E8E93`, `#AEAEB2`, `#C7C7CC`, `#D1D1D6`, `#E5E5EA`, `#F2F2F7` |

### 3.1.1 Token map to shadcn/ui variables

shadcn/ui components read fixed variable names. Put each Clipverti token under the shadcn/ui name below in `tokens.css`, so the copied components work without edits to their colour classes.

| Clipverti token | shadcn/ui variable | Note |
| --- | --- | --- |
| `canvas` | `--background` | Page background |
| `text` | `--foreground` | |
| `surface` | `--card`, `--popover` | Cards, dialogs, sheets, menus. Add the matching `-foreground` variables, set to `text` |
| `accent` (button fill) | `--primary` | Use the button fills from Section 3.2, not the icon blue. `--primary-foreground` is white |
| `text-secondary` | `--muted-foreground` | |
| neutral scale, step 5 | `--muted`, `--secondary` | Subtle fills for chips and quiet buttons |
| neutral scale, step 4 | `--accent` | **Name clash.** In shadcn/ui, `--accent` means the neutral hover fill (menu rows, ghost button hover). It is **not** the Clipverti blue. The blue is `--primary` |
| `border` | `--border`, `--input` | |
| `accent` (icon and focus blue) | `--ring` | The visible focus ring |
| `danger` | `--destructive` | Check white text on it (Section 3.2) |
| `success`, `warning` | `--success`, `--warning` | shadcn/ui has none. Add them with matching `-foreground` values and expose them in the Tailwind theme block, so `bg-success` and `text-warning` work |
| `switch-off` | `--switch-off` | The shadcn/ui Switch uses `bg-input` when off. Edit the copied `switch.tsx` to use `bg-switch-off` |
| Card radius, 12 px | `--radius` | shadcn/ui derives its small, medium, and large radii from this one value. Buttons and chips are fully rounded, so set `rounded-full` in the copied `button.tsx` and `badge.tsx` variants |

Do not generate the shadcn/ui sidebar or chart components or their variables. Clipverti uses a top bar (desktop) and a bottom tab bar (mobile).

### 3.2 Contrast fixes the light theme needs

The ratios below are calculated from the stated colours, so verify them with a contrast tool. Normal-size text needs 4.5:1.

| Use in the light reference | Problem | Fix |
| --- | --- | --- |
| White text on `#007AFF` buttons (Choose Video, Buy Credits, Generate) | About 4.0:1 | Use `#0062CC` (about 5.8:1) as the button fill; keep `#007AFF` for icons and large text |
| `#8E8E93` for "(1 min / cr)", inactive step labels, subtext | About 3.3:1 on white | Use about `#6C6C70` (about 5:1) |
| Green text on a pale green pill ("Auto Safe Zones Active") | About 2:1 | Use a darker green for text, such as `#1F7A36` (about 5.4:1) |
| Orange text ("Pay-As-You-Go" tag) | About 2.2:1 on white | Use dark text with an orange icon, or a darker amber such as `#9A5B00` (about 5.4:1) |
| Blue small labels and links (`#007AFF`, 12 px) | About 4.0:1 | Use the darker blue, or make the text larger |

In dark mode, white at 40% on the card colour is about 3.7:1. Use white at 60% or more for any text people need to read.

**Button fills in both themes.** White text on the dark-mode blue `#0A84FF` is about 3.7:1, which also fails. Use `#0071E3` (about 4.7:1) as the `--primary` fill in dark mode. White text on the reference reds (`#FF453A` in dark, `#FF3B30` in light) is about 3.4:1 and 3.6:1. For a filled destructive button, use a darker red such as `#B3261E` (about 6.5:1). Verify every pair with a contrast tool before you ship.

---

## 4. Design tokens beyond colour

### 4.1 Typography (option B)

Font stack: `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", Inter, "Helvetica Neue", system-ui, sans-serif`. Apple devices use their system font; others fall back to Inter. Self-host Inter.

| Use | Size | Weight |
| --- | --- | --- |
| Hero headline | 36 / 48 / 54 px (small / medium / large screens), line height 1.08, tight tracking | 700 |
| Section title in a panel | 22–24 px | 600 |
| Subsection title | 20 px | 600 |
| Card title | 15 px | 600 |
| Body | 13–17 px | 400 |
| Small labels | 11–12 px | 500–600 |
| Spec labels (ratio, credits) | 11–12 px monospace | 400–600 |

Do not put information users must read in 11 px text.

### 4.2 Spacing and shape (option B)

- Header 56 px tall; content centred, about 1152 px wide, with 24 px side margins.
- Dropzone 16 px corners; cards 12 px; step segments 9 px; buttons, chips, and nav fully rounded.
- Gaps of 14–40 px between blocks; 40 px padding inside the dropzone.

### 4.3 Option A tokens

If A is chosen, `DESIGN.md` is the list (dark only). Its type scale is Newsreader at 48/36/24/20 px for headlines and Hanken Grotesk for interface text, with 12 px corners on panels, 8 px on cards, and fully rounded controls.

### 4.4 Implementation rules

**Component library: shadcn/ui (decision made).**

- Use shadcn/ui for every standard control. Add components with the CLI (`npx shadcn@latest add <name>`). The CLI copies the source into `apps/web/src/components/ui/`, and the team owns that code. Choose the Radix base when you run `init`.
- Do not hand-write a control that shadcn/ui already has (dialog, sheet, drawer, menu, tabs, checkbox, switch, slider, and so on). Radix gives these the focus handling, keyboard support, and ARIA roles that Section 10 requires.
- Tailwind CSS v4 is configured in CSS. Do not add a `tailwind.config.js`, and do not use the Tailwind CDN script.
- Put every value in `tokens.css` as a variable, with one set per theme. Map the tokens to shadcn/ui's variable names as in Section 3.1.1. Components never hard-code colours, sizes, or radii.
- Edit the copied components in `components/ui/` only to apply tokens, shapes (for example `rounded-full` buttons), and the fixes in this spec. Do not edit their behaviour. Record each edit in a comment at the top of the file, so a later `shadcn add --overwrite` does not lose it silently.
- Build app-specific components by composing the `ui/` components. Only build from raw Radix or plain HTML when shadcn/ui has no fit (Section 4.5, last table).
- Use the `cn()` helper (`src/lib/utils.ts`) for class names. Use lucide-react for icons.
- Self-host the fonts and icons. Use `next/font` for Inter.
- Build the theme switch and the early theme script in Task 2.10. They may use `next-themes`, which the shadcn/ui documentation recommends for dark mode. Keep the `dark` class on the root element, follow the device setting by default, and give "System" as one choice.

### 4.5 Component map

| Clipverti need | shadcn/ui component |
| --- | --- |
| Buttons (Choose a video, Generate clips, Buy credits, Download) | `Button` |
| Platform cards | `Checkbox` inside a `Label` card (checkbox cards). Never `Switch` |
| Rights confirmation, Advanced options | `Checkbox` with `Label`; `Switch` only for true on/off settings (for example split-screen once Req 22 ships) |
| Credit chip, status pills, preset labels | `Badge` |
| Panels, clip cards, pack cards | `Card` |
| Avatar menu, account menu, theme choice | `DropdownMenu` and `Avatar` (`RadioGroup` items for Light, Dark, System) |
| Advanced settings on desktop; confirmations | `Dialog` (and `AlertDialog` for destructive actions such as delete account) |
| Bottom sheets on mobile (trim, captions, audio, advanced) | `Drawer` (built on vaul, drag to close). Use `Sheet` for side panels such as the desktop inspector if needed |
| Clip length and clip count | `Slider`, with `Input` for a typed value |
| Audio choice (four options), caption style choice | `RadioGroup`, or `ToggleGroup` for a compact row |
| Login code entry | `InputOTP` |
| Forms and fields | `Input`, `Textarea`, `Label`, `Select`, and `Form` (React Hook Form with a schema) |
| Upload and processing progress | `Progress` (plain-language text beside it, never percentages by default, Req 24) |
| Swipeable full-screen clip cards (mobile review) | `Carousel` (Embla) |
| Review layout panels (desktop) | `Resizable` for grid, timeline, and inspector panels |
| Top navigation | `NavigationMenu` or plain links with `Button` variants; mobile bottom tab bar is custom (below) |
| Toasts ("Clips are ready", "Copied") | `Sonner` |
| Notices and error messages | `Alert` |
| Loading states | `Skeleton` |
| Hints on hover (desktop only) | `Tooltip` |
| Long lists, transcripts | `ScrollArea` |
| Project list and admin tool tables | `Table` |
| Section dividers | `Separator` |

**Custom components (no shadcn/ui equivalent).** Build these from the tokens and the `ui/` primitives above.

- Three-step indicator.
- Dropzone (drag highlight, built on the browser drag events, with a `Button` inside).
- Mobile bottom tab bar.
- Review timeline and clip grid.
- Trim control with word snapping, and the caption word editor.
- Docked action bar.

---

## 5. Layout and the two experiences

**Desktop.** Fixed top navigation bar (logo, New Project, Projects, credit chip, Buy Credits, avatar), content centred. **This replaces the sidebar I assumed earlier in the PRD.**

**Mobile.** The reference hides navigation below the medium breakpoint (`hidden md:flex`) and provides nothing in its place. Design a bottom tab bar, respect safe areas, use 44 px touch targets, and decide how the docked action bar sits above the tab bar.

**Steps 1 and 2 on one screen.** The reference shows upload and platform selection together with a docked bar for "Generate". Keep that on desktop. On mobile, decide whether they are separate steps (Section 11).

Follow the two-experiences rule in PRD Section 6, and design each screen for both devices and both themes.

---

## 6. Screen inventory

Each screen is needed on desktop and mobile, in both themes.

| Screen | Desktop reference | Mobile design | Notes |
| --- | --- | --- | --- |
| New Project (upload, platforms, generate) | Yes, dark and light | **Missing** | Section 7 |
| Login (email code) | None | None | Req 1 |
| Processing / progress | None | None | Plain-language messages (Req 24) |
| Review | None | None | The hero screens: desktop grid, timeline, inspector; mobile swipe cards |
| Trim, caption, and audio editing | None | None | Bottom sheets on mobile |
| Export and share | None | None | Share sheet on mobile (Req 43) |
| Projects ("Recent Clips") | Nav link only | None | Req 10, 11 |
| Credits and buy a pack | Credit chip only | None | Include the not-enough-credits state |
| Account and settings | None | None | Theme switch, account deletion, retention periods |
| Legal pages | None | None | Req 55 |
| Add to Home Screen prompt | None | None | Req 58, 59 |
| Empty, loading, and error states | None | None | Every screen |

---

## 7. New Project screen, element by element

| Element in the reference | Verdict | Reason |
| --- | --- | --- |
| Top bar: logo, tabs, credit chip, Buy Credits, avatar | **Keep, with changes** | Replace the logo with the Clipverti wordmark. Credits and checkout are Req 46 and 47. "Recent Clips" should list projects. "Presets" has no version 1 requirement (presets are configuration, not user-managed), so hide it. Add the theme switch in the avatar menu (`DropdownMenu`) |
| Hero: pill tag, large headline, subtext | **Change** | This is marketing. Put it on a landing page. On the working screen use a short title. Copy issues are in Section 8 |
| Three-step indicator | **Keep** | Matches the three-step flow |
| Dropzone with drag highlight and "Choose Video" button | **Keep** | Req 5. On mobile, change the label to "Choose a video". The accepted types (MP4, MOV only) and limits (5 GB, 90 min) are proposed values, so read them from configuration (Req 8) |
| Three technical chips (Chunked Resume, Audio Normalizer, Encrypted Storage) | **Replace** | Jargon breaks the plain-language goal. Use plain benefits, such as "Uploads resume if your connection drops". Two chips make claims we cannot back (Section 8) |
| Optional .SRT row | **Keep, reword** | Req 62. The wording about billing depends on PRD Open Question 14 |
| Rights confirmation checkbox | **Change** | The prototype ticks it by default (`checked`), in both themes. Req 61 requires an unticked box, with Generate disabled until it is ticked. The wording is good, pending lawyer review |
| Six platform cards | **Keep, with changes** | Build as checkbox cards (shadcn/ui `Checkbox` inside a `Label` card), not iOS switches. Show a consistent status label: X and LinkedIn say "Preset Available" while the others say "Auto Safe Zones Active", so finish all six presets before launch (Req 13). Take lengths and ratios from the preset configuration |
| Three feature cards | **Remove from this screen** | Marketing content with unverified claims. Move to the landing page |
| Footnote chips (resumable upload, retry, GPU cluster) | **Remove** | Jargon |
| Docked bottom bar with summary, credit cost, Generate | **Keep, with changes** | Matches Req 47. Rename "Generate Viral Clips" to "Generate clips", drop "ranked virality metrics" and the fixed "6-10 clips" promise. Disabled until upload completes and the box is ticked. When credits are short, show Buy credits. On mobile, sit above the tab bar |
| Advanced Settings modal | **Keep, with changes** | The clip length slider is Req 15, but it starts at 15 s and the PRD range is 20 to 90 s (proposed), so align them. Replace "Hook Detection Sensitivity" (virality scores are a non-goal) with number of clips. Show the split-screen toggle only once Req 22 exists. Use a `Dialog` on desktop and a `Drawer` (bottom sheet) on mobile |
| Footer | **Change** | Show "© [current year] Clipverti" and read the year from the clock. Remove "macOS Web Engine". Show "System Operational" only if a real status source feeds it. Add Terms, Privacy, Acceptable Use, and Takedown links (Req 55) |

---

## 8. Copy and claims audit (Req 63)

Every claim shown to users must be true and verifiable.

| Claim in the reference | Problem | Use instead |
| --- | --- | --- |
| "Viral Vertical Clips", "Generate Viral Clips", "ranked virality metrics", "Top 10% hooks" | Cannot be promised. Virality scores are a PRD non-goal | "Ready-to-post vertical clips" |
| "Zero manual editing" | The product has a review and edit step | "Minimal editing" |
| "99.2% transcription accuracy" | No basis. Accuracy varies by audio and is a PRD risk (Open Question 3) | Remove, or publish a measured figure with its test conditions after Task 1.10 |
| "End-to-End Encrypted Storage" | The servers must read the video to process it, so end-to-end encryption cannot hold | Say "Videos are deleted after N days" (Req 56). Say "encrypted storage" only after verifying the provider's settings |
| "AI Audio Normalizer v2.4" | Loudness normalization is not in the PRD | Remove, or add it as a requirement |
| "MrBeast and Alex Hormozi styles" | Real people's names imply endorsement and invite legal risk | Name caption styles ourselves |
| "Dual-speaker mode ready", "instantaneous multi-person split screens", "autonomous active-speaker reframing" | Req 22 is a Should, not a Must | Claim it only after it ships |
| "Estimated export: 6-10 clips" | A promise the system cannot guarantee | Show the real count after analysis |
| "Skip automatic speech-to-text billing" | Depends on Open Question 14 | "We'll use your captions instead of generating them" |
| "Credits never expire", "Zero recurring fees" | Matches Req 48, which is proposed and tied to Open Question 5 | Publish once that is decided; it is the core of the offer |
| "Max 60s" on YouTube Shorts, and other length limits | Platform limits have changed more than once. As far as I know, Shorts has allowed up to three minutes since late 2024, so verify | Use "Recommended length" wording from the preset configuration |
| "dark banner frame" (LinkedIn card) | Mentions a theme in copy | "clean banner frame" |
| "Vertical Studio" (logo, page title, footer, any copy) | Old working name | "Clipverti" |
| "System Operational" | A static label is misleading | Drive it from a real status source, or remove it |
| "GPU-accelerated rendering cluster" | Internal detail | Remove |

---

## 9. Defects in the reference to fix

1. **Rights checkbox is pre-ticked** in both themes. Must start unticked (Req 61).
2. **Switch styling is broken in both themes.** The custom `.apple-switch` rules clash with the Tailwind forms plugin, and the screenshots show checkboxes with a stray white circle at each card's top-right corner. Build platform selection as accessible checkbox cards and do not copy this switch.
3. **Heading overlap.** "Drop your master recording here" wraps and overlaps the line under it in both screenshots. Fix width and line height.
4. **The docked action bar covers the footer** and the footnote row beneath the cards (the footer year and the status label are hidden behind it). Give the page bottom padding equal to the bar's height, and on mobile place the bar above the tab bar.
5. **Prototype-only tooling.** Tailwind CDN, Google Fonts links, an icon font from Google, and a hotlinked avatar image. Compile Tailwind, self-host fonts, use lucide-react icons, and use the real user avatar.
6. **No mobile navigation** (Section 5).
7. **Contrast failures** in both themes (Section 3.2).
8. **The modal** has no dialog role, focus handling, or Escape to close. Use shadcn/ui `Dialog` and `Drawer`, which provide all three, and test them.
9. **Footer year** is 2025.
10. **Theme baked into the markup,** so the reference cannot switch themes (Section 3).
11. **Old product name.** The logo uses the old working name, "Vertical Studio". Replace it, and any page title, footer, or copy that uses the old name, with Clipverti. Do not copy the reference logo.

---

## 10. Accessibility

- Meet WCAG 2.2 AA in both themes. Small secondary text needs at least 4.5:1 contrast.
- Build switches, checkboxes, and cards from shadcn/ui components (real form inputs with labels) and keep a visible focus ring. Do not remove the ring that `--ring` provides.
- Modals and sheets: use shadcn/ui `Dialog`, `AlertDialog`, and `Drawer`. They give the dialog role, move focus in, trap it, close with Escape, and return focus afterwards. Test this on each one, and on custom wrappers.
- Do not rely on colour alone for status. Pair the green "Auto Safe Zones Active" pill with text or an icon.
- Touch targets at least 44 px on mobile; essential text at least 12 px.
- Respect reduced-motion settings for the pulsing dots, scaling, and any caption animation.

---

## 11. Open design decisions

1. **D1:** visual direction, A or B (Section 2). Default: B.
2. On mobile, are upload and platform selection one screen or two steps?
3. Which file types are accepted (MP4 and MOV only, or more such as WebM)? iPhone footage is often HEVC in a MOV file, so confirm support.
4. Is the .SRT row always visible, as in the reference, or inside Advanced? Default: visible, as in the reference.
5. Do "Advanced settings" save per project or as the user's default?
6. Does "Presets" ever become a user-managed screen? Default: not in version 1.
7. **Resolved.** The product name is "Clipverti" (one word). The icon set is lucide-react (shadcn/ui default). Still open: the Clipverti logo and app icon (see item 10).
8. Where does the theme switch live (account menu by default), and does it offer "System" as a third choice?
9. The review, processing, credits, login, and project list screens still need designs, for both devices and both themes.
10. The Clipverti logo, wordmark, favicon, and PWA app icons (all sizes, including a maskable icon). The reference logo is not usable.
11. Domain layout (PRD Open Question 16): if the landing page and the app use separate addresses, the landing page also needs a design. It holds the marketing content removed from the New Project screen (Section 7).
