---
name: "myworks Dark Neon"
description: "An arcade-inspired dark neon design system for a personal 3D & game portfolio, balancing nocturnal glow accents with high-legibility Korean body copy."
---

## Overview

**myworks Dark Neon** is built for a creator who builds 3D spaces and mini-games through conversation with AI. The interface evokes a late-night indie arcade marquee: a deep navy-black canvas (`#0a0b14`) where three disciplined neon accents—magenta (`#ff4da6`), cyan (`#00e5ff`), and warm amber-orange (`#e07a4f`)—illuminate only focal headings, active borders, and primary actions.

Readability always comes before spectacle. Body copy stays crisp in off-white (`#e6e8f2`) at 4.5:1+ contrast, animations avoid flashing or large shifts, and `prefers-reduced-motion` disables transitions cleanly.

## Colors

The palette preserves the creator's dark navy-black ground and card surfaces, pairing them with three neon accents and contrast-verified `on-*` foregrounds from the tonal spread:

- **Primary (`#ff4da6`)**: Neon Magenta-Pink. Reserved for the hero name marquee, primary CTA fills, and active focus rings. Paired with `#0a0b14` dark text (`6.2:1` contrast).
- **Secondary (`#00e5ff`)**: Neon Cyan. Used for navigation links, card hover borders, feature tags, and interactive focus outlines. Paired with `#0a0b14` dark text (`12.3:1` contrast).
- **Tertiary (`#e07a4f`)**: Warm Neon Orange (carried over from the previous theme). Used for "완성" status badges, high-score highlights, and warm accents. Paired with `#0a0b14` dark text (`6.1:1` contrast).
- **Surfaces**: `#0a0b14` page canvas, `#141628` card & input surface, `#1c1f36` elevated surface, `#242845` hover/pressed surface.

```yaml
colors:
  primary: "#ff4da6"
  on-primary: "#0a0b14"
  primary-soft: "#3e0022"
  on-primary-soft: "#ffd9e5"
  secondary: "#00e5ff"
  on-secondary: "#0a0b14"
  secondary-soft: "#00363d"
  on-secondary-soft: "#9cf0ff"
  tertiary: "#e07a4f"
  on-tertiary: "#0a0b14"
  tertiary-soft: "#370e00"
  on-tertiary-soft: "#ffdbce"
  surface: "#0a0b14"
  on-surface: "#e6e8f2"
  surface-container: "#141628"
  on-surface-container: "#e6e8f2"
  surface-elevated: "#1c1f36"
  on-surface-elevated: "#f1efff"
  surface-bright: "#242845"
  on-surface-muted: "#a9a9c1"
  outline: "#2d2f42"
  outline-strong: "#44455a"
  error: "#ff5449"
  on-error: "#0a0b14"
```

## Typography

Korean body and UI copy use **Noto Sans KR** (Google Fonts substitute for **Pretendard**, which is not hosted on Google Fonts; static builds may also prepend Pretendard via CDN). The `myworks` logo and hero display accents use **Orbitron** for an authentic geometric arcade-sign presence. File paths, character counters, and timestamps use **JetBrains Mono**.

```yaml
typography:
  display-lg:
    fontFamily: "Orbitron"
    fontSize: 52px
    fontWeight: 800
    lineHeight: 60px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Orbitron"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 40px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Noto Sans KR"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Noto Sans KR"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Noto Sans KR"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Noto Sans KR"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: -0.1px
  body-lg:
    fontFamily: "Noto Sans KR"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Noto Sans KR"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Noto Sans KR"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Noto Sans KR"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Noto Sans KR"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

The layout uses a **Fixed-Max-Width Grid** (`1080px` max content width) centered inside a `1440px` desktop viewport, scaling down to `768px` tablet and `375px` mobile with `20px`–`24px` outer gutters.

- **Top Navigation**: Fixed `60px` height, translucent `#0a0b14` (`85%` opacity) with `1px` bottom border (`rgba(0, 229, 255, 0.18)`).
- **Hero**: Occupies at least `55vh` (`min-height: 460px` on desktop) to establish immediate 3-second recognition.
- **Featured Works**: `3` columns on desktop (`1440px`), `2` columns on tablet (`768px`), `1` column on mobile (`375px`), with `24px` grid gap.
- **Practice Works**: Compact `2`–`4` column secondary grid below featured works with reduced visual weight.
- **Guestbook**: `2`-column split on desktop (input form left, message list right) collapsing to stacked `1`-column on tablet and mobile.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 72px
  page-margin: 24px
```

## Elevation & Depth

Depth is achieved through **dark tonal layering** (`#0a0b14` → `#141628` → `#1c1f36`) combined with **controlled neon glow** (`text-shadow` and `box-shadow`). Glow is never applied to body paragraphs.

- **Logo / Hero Neon Text Glow (`primary`)**: `text-shadow: 0 0 8px rgba(255, 77, 166, 0.65), 0 0 24px rgba(255, 77, 166, 0.30);`
- **Cyan Accent Text Glow (`secondary`)**: `text-shadow: 0 0 8px rgba(0, 229, 255, 0.55), 0 0 18px rgba(0, 229, 255, 0.22);`
- **Primary Button Default Glow**: `box-shadow: 0 0 14px rgba(255, 77, 166, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.25);`
- **Primary Button Hover Glow**: `box-shadow: 0 0 22px rgba(255, 77, 166, 0.60), 0 6px 20px rgba(0, 0, 0, 0.45);`
- **Card Default Border**: `1px solid rgba(230, 232, 242, 0.10)` with `box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);`
- **Card Hover Border & Glow**: `1px solid rgba(0, 229, 255, 0.65)` with `box-shadow: 0 0 20px rgba(0, 229, 255, 0.20), 0 12px 28px rgba(0, 0, 0, 0.50);` and `transform: translateY(-4px);`
- **Focus Ring (Keyboard Navigation)**: `outline: 2px solid #00e5ff; outline-offset: 2px; box-shadow: 0 0 0 4px rgba(0, 229, 255, 0.25);`
- **Background Atmosphere**: Subtle `32px × 32px` grid lines at `rgba(0, 229, 255, 0.04)` opacity, plus a soft radial vignette (`rgba(255, 77, 166, 0.08)` top-left, `rgba(0, 229, 255, 0.06)` top-right).

## Shapes

Crisp, slightly technical geometry with consistent corner radii: `16px` for featured cards, `12px` for secondary cards and guestbook panels, `10px` for buttons and inputs, and `9999px` for status badges and skill tags.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are snappy (`150ms`–`220ms`), animating only `transform`, `opacity`, `border-color`, and `box-shadow`. No continuous blinking or heavy motion. All transitions and hover lifts are disabled when `@media (prefers-reduced-motion: reduce)` is active.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  card-lift:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 280ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone**: Warm, humble, and curious — a non-coder office worker sharing experiments with colleagues, students, and friends.
- **Language**: Natural Korean for all UI labels, descriptions, and empty states; English/code only for the `myworks` brand mark and file paths.
- **Placeholders**: Keep `[이름]` explicit where the creator will insert their name.
- **Guestbook Empty State**: Friendly encouragement inviting the first visitor to leave a note ("아직 남긴 글이 없어요. 첫 번째 발자국을 남겨 보세요!").

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
