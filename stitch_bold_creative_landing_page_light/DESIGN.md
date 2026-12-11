---
name: Vertical Studio
colors:
  surface: '#121317'
  surface-dim: '#121317'
  surface-bright: '#38393d'
  surface-container-lowest: '#0d0e12'
  surface-container-low: '#1a1b20'
  surface-container: '#1f1f24'
  surface-container-high: '#292a2e'
  surface-container-highest: '#343439'
  on-surface: '#e3e2e7'
  on-surface-variant: '#c4c5d9'
  inverse-surface: '#e3e2e7'
  inverse-on-surface: '#2f3035'
  outline: '#8e90a2'
  outline-variant: '#434656'
  surface-tint: '#b9c3ff'
  primary: '#b9c3ff'
  on-primary: '#002388'
  primary-container: '#2b59ff'
  on-primary-container: '#ecedff'
  inverse-primary: '#1049f1'
  secondary: '#ffb1c5'
  on-secondary: '#65002f'
  secondary-container: '#e30071'
  on-secondary-container: '#fffbff'
  tertiary: '#ffb59d'
  on-tertiary: '#5d1900'
  tertiary-container: '#c13f06'
  on-tertiary-container: '#ffeae4'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#dde1ff'
  primary-fixed-dim: '#b9c3ff'
  on-primary-fixed: '#001356'
  on-primary-fixed-variant: '#0035be'
  secondary-fixed: '#ffd9e1'
  secondary-fixed-dim: '#ffb1c5'
  on-secondary-fixed: '#3f001b'
  on-secondary-fixed-variant: '#8f0045'
  tertiary-fixed: '#ffdbd0'
  tertiary-fixed-dim: '#ffb59d'
  on-tertiary-fixed: '#390c00'
  on-tertiary-fixed-variant: '#832600'
  background: '#121317'
  on-background: '#e3e2e7'
  surface-variant: '#343439'
  surface-card: '#14161e'
  surface-elevated: '#1c1f2b'
  surface-banner: '#181b26'
  border-subtle: '#242838'
  border-medium: '#2e3345'
  border-high: '#373c52'
  accent-blue: '#3b82f6'
typography:
  headline-xl:
    fontFamily: Newsreader
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Newsreader
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Newsreader
    fontSize: 36px
    fontWeight: '600'
    lineHeight: 44px
    letterSpacing: -0.015em
  headline-lg-mobile:
    fontFamily: Newsreader
    fontSize: 26px
    fontWeight: '600'
    lineHeight: 34px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Newsreader
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Newsreader
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  title-md:
    fontFamily: Hanken Grotesk
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Hanken Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 26px
  body-md:
    fontFamily: Hanken Grotesk
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 22px
  body-sm:
    fontFamily: Hanken Grotesk
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
  label-lg:
    fontFamily: Hanken Grotesk
    fontSize: 13px
    fontWeight: '600'
    lineHeight: 18px
    letterSpacing: 0.03em
  label-sm:
    fontFamily: Hanken Grotesk
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.05em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1.25rem
  gutter-mobile: 0.75rem
  margin: 2rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

Vertical Studio combines high-velocity AI multimedia productivity with a sleek, dark-mode creator aesthetic. The visual tone is energetic, premium, and futuristic, designed to evoke immediate technical capability and creator-economy focus. 

The aesthetic is anchored in a dark obsidian canvas balanced by electric tricolor linear gradients (cobalt blue into neon magenta and vibrant coral/orange), paired with crisp semi-translucent cards and subtle structural borders. Typography balances modern, punchy display serif accents with high-precision, utilitarian grotesk body copy to provide an elevated, editorial tech feel.

## Colors

The palette operates on deep midnight and charcoal neutrals illuminated by high-voltage accent transitions:

- **Primary (`#2B59FF`)**: Electric royal cobalt used for core actions, technology badging, and audio/video feature highlights.
- **Secondary (`#FF2A85`)**: Fluorescent magenta signifying active hooks, TikTok presets, and high-energy alerts.
- **Tertiary (`#FF6B35`)**: Radiant neon coral indicating credits, instant conversion metrics, and primary CTA endings.
- **Surfaces & Neutrals**: 
  - Base canvas: `#0D0E12` (deepest matte space).
  - Main cards/containers: `#14161E`.
  - Elevated chips, icon badges, and controls: `#1C1F2B`.
  - Borders: Ranging systematically from `#242838` (default subtle line) to `#373C52` (interactives and profile rims).

## Typography

The typography pairs the editorial authority of **Newsreader** for headings with the contemporary geometric legibility of **Hanken Grotesk** across body text and interface controls.

- **Headlines (`Newsreader`)**: Reserved for bold promotional statements, hero hooks, and section titles. Rendered with tight tracking and heavier weights (`600` to `700`) to maintain a commanding presence.
- **Body & Labels (`Hanken Grotesk`)**: Clean, highly readable geometric sans-serif tuned for dense metadata, platform configuration labels, and telemetry copy.
- **Gradients in Type**: Major punchlines in `headline-xl` use inline text clips across the primary-to-tertiary gradient spectrum.

## Layout & Spacing

Vertical Studio follows a fixed-max-width centered container (`max-w-7xl` or ~1280px) on top of a full-bleed dark canvas:

- **Desktop (1024px+)**: Standard section gutters of `1.25rem` (20px) and page margins of `2rem` (32px). Cards and sections maintain vertical rhythms using `space-xl` (40px) or `space-lg` (24px).
- **Mobile (<768px)**: Gutters compress to `0.75rem` (12px) and canvas margins drop to `1rem` (16px). Grids collapse from 3 columns down to 1 column.
- **Component Padding**: Standardized across small tags (`space-xs` to `space-sm`), interactive buttons (`space-md` horizontal, `space-sm` vertical), and content cards (`space-md` to `space-xl`).

## Elevation & Depth

Visual depth is achieved through layered matte surfaces, low-contrast structural borders, and backdrops:

- **Surface Tiers**: Base background (`#0D0E12`) hosts medium cards (`#14161E`), which nest elevated controls and action nodes (`#1C1F2B`).
- **Borders over Shadows**: Shadows are minimized (`shadow-sm` and `shadow-md` only for primary CTA buttons and status badges). Visual definition relies on fine `1px` borders in shades of `#242838`, with interactive elements illuminating to accent colors (e.g., `#2B59FF/50`, `#FF2A85/50`) on hover.
- **Glassmorphism**: Applied selectively to floating navigation bars and modals (`backdrop-blur-md` with 80-90% surface opacity).

## Shapes

The design uses a refined, hybrid shape grammar:

- **Structured Panels & Containers (`rounded-xl` / 12px)**: Applied to master dropzones, feature summary boxes, and configuration drawers.
- **Medium Elements (`rounded-lg` / 8px)**: Used for platform preset cards, modal sub-panels, and secondary callouts.
- **Capsules & Pills (`rounded-full` / 9999px)**: Extensively used for all primary interactive elements: CTA buttons, stage trackers, navigation links, toggle switches, and credit chips.

## Components

### Buttons
- **Gradient Action CTA**: Pill-shaped (`rounded-full`), using `bg-gradient-to-r from-[#2B59FF] via-[#FF2A85] to-[#FF6B35]`, crisp white text, delicate inset border (`border-white/20`), and subtle scaling/press feedback.
- **Secondary / Tertiary Buttons**: `bg-[#1C1F2B]` with border `#2E3345` or `#373C52`, pill-shaped, transitioning to white text on hover.

### Badges & Chips
- Fully rounded pills with subtle backgrounds (`#181B26` or `#0D0E12`) paired with explicit hairline borders (`border-[#2B3145]`). Often feature colored dot indicators (e.g., pulsing magenta credit dots or neon orange status markers).

### Cards
- Set on `#14161E` with `#242838` borders and `rounded-lg` or `rounded-xl`. Hover states trigger border shifts to the card's specific feature accent color (cobalt, magenta, or coral).

### Form Controls & Toggles
- **Switches**: Custom pill sliders (`w-10 h-5`) with high-contrast accent backgrounds (`#FF2A85`, `#FF6B35`, `#2B59FF`) when checked and smooth rounded knobs.
- **Checkboxes**: Squared with soft corners (`rounded`), utilizing `accent-[#2B59FF]`.
- **Range Sliders**: Accented by primary container fills with supporting micro-labels for min, target, and max thresholds.

### Step Indicator
- Capsule-style segmented container (`bg-[#0D0E12]` with border `#242838`), linking numbered pill nodes with divider lines (`#2E3345`).