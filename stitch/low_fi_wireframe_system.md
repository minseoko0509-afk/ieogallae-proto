---
name: "이어갈래? Sticker Brand System"
description: "Playful sticker-style mobile design system for 이어갈래? featuring lilac canvas (#F4EEFF), deep purple ink and 1.5px outlines (#3B2A6B), purple (#7B5CD6), pink (#FF5FA2), and yellow (#FFE27A)."
---

## Overview

A playful, sticker-inspired visual design system for **이어갈래?**, a link-based year-end meetup scheduler for 20-somethings in Korea. Built on a 390×844 mobile viewport, it pairs a soft lilac background (`#F4EEFF`) with crisp white and yellow sticker cards, 1.5px deep purple (`#3B2A6B`) outlines, vibrant purple (`#7B5CD6`) primary actions, and pink (`#FF5FA2`) highlights.

## Colors

Brand sticker palette anchored by deep purple outlines and high-contrast surfaces:

- **Primary (`#7B5CD6`):** Primary CTA buttons, active tabs, and selected calendar endpoints.
- **Deep Purple (`#3B2A6B`):** Primary ink, 1.5px sticker borders, and high-emphasis badges.
- **Surface (`#F4EEFF`):** Soft lilac app background.
- **Surface Subtle (`#FFFFFF`):** Crisp white sticker cards, inputs, modals, and bottom sheets.
- **Pink (`#FF5FA2`):** Playful accent highlights, rank badges, and progress markers.
- **Yellow (`#FFE27A`):** Sticker callout banners, notice cards, and mascot/illustration frames.

```yaml
colors:
  primary: "#7B5CD6"
  on-primary: "#FFFFFF"
  deep-purple: "#3B2A6B"
  on-deep-purple: "#FFFFFF"
  surface: "#F4EEFF"
  on-surface: "#3B2A6B"
  surface-subtle: "#FFFFFF"
  on-surface-subtle: "#3B2A6B"
  border: "#3B2A6B"
  muted: "#6B5B95"
  pink: "#FF5FA2"
  yellow: "#FFE27A"
  on-yellow: "#3B2A6B"
```

## Typography

All UI copy uses **Pretendard** (substituted with **Noto Sans KR** on Google Fonts) in casual, friendly Korean (반말). Three scale levels: Title (22px), Body (15px), and Caption (12px).

```yaml
typography:
  title-lg:
    fontFamily: "Noto Sans KR"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.3px
  body-md:
    fontFamily: "Noto Sans KR"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: -0.1px
  body-bold:
    fontFamily: "Noto Sans KR"
    fontSize: 15px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: -0.1px
  caption-sm:
    fontFamily: "Noto Sans KR"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile-first single-column layout (390×844) with 20px horizontal page padding and a minimum 44px touch target height for all interactive controls.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 20px
  section: 24px
  page-margin: 20px
```

## Elevation & Depth

Tactile sticker aesthetic: crisp 1.5px solid `#3B2A6B` outlines around cards, buttons, inputs, and chips, with flat color blocking (`#FFFFFF`, `#FFE27A`, `#FF5FA2`, `#7B5CD6`) against the `#F4EEFF` lilac canvas. Modals and bottom sheets sit over a `#3B2A6B` dimmed scrim.

## Shapes

Cards, containers, buttons, and inputs use crisp 0px pixel corners paired with 1.5px–2px `#3B2A6B` outlines and hard pixel drop shadows. Circular avatars and toggles keep full rounding.

```yaml
rounded:
  sm: 0px
  DEFAULT: 0px
  md: 0px
  lg: 0px
  full: 9999px
```

## Motion & Micro-interaction

Snappy sticker state feedback with no decorative looping animation.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: ease-out
```

## Voice & Content Strategy

- **Tone:** Friendly, casual Korean (반말) tailored for 20-something friends in KakaoTalk group chats.
- **Exact Copy:** Preserve all user-specified Korean copy verbatim.
- **Screen ID:** Every screen displays a small screen ID badge (e.g., `L0`, `A1`, `A3-M`) at the top-left.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
