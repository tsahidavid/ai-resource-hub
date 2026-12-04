# DESIGN.md — AI Resource Hub

The look is quiet, dense and fast: closer to Linear and Raycast than to a marketing site. The content (tools, previews, notes) carries the colour; the chrome stays neutral. Hebrew RTL is the primary direction. Latin product names and URLs are isolated LTR runs inside it.

## Principles

1. **Content first.** Neutral surfaces with one accent. Colour is reserved for state: selected, favourite, verification, link health.
2. **One action per area.** Every screen has a single primary button. Everything else is secondary, ghost or in a menu.
3. **Honest UI.** Unverified data looks unverified (badge plus note). Features that aren't built say so where they would appear. There are no dead buttons.
4. **Keyboard parity.** Everything a pointer can do, the keyboard can do: ⌘K, `/`, `N`, focus rings everywhere, a skip link, and arrow keys in the radix menus.
5. **Instant.** Optimistic writes, skeletons instead of spinners, no layout shift when data arrives.
6. **Exceptions, not defaults.** A value every row shares is noise. Cards, lists and the table hide the default status (`טרם בדקתי`) and show only the others; the Inbox states unverified tool links once, as a count with any shared reason, instead of on every row.

## Tokens (`src/app/globals.css`)

Components use semantic tokens only (`bg-surface`, `text-text-2`, `border-border`…). They never use raw palette values.

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | `#fafaf9` | `#0c0c0e` | page |
| `surface` / `surface-2` / `surface-3` | `#fff` / `#f4f4f2` / `#ebebe8` | `#141416` / `#1b1b1e` / `#242428` | cards, hover, pressed |
| `border` / `border-strong` | `#e6e6e2` / `#d4d4cf` | `#26262a` / `#36363c` | hairlines, inputs |
| `text` / `text-2` / `text-3` | `#18181b` / `#52525b` / `#6b6b74` | `#ededef` / `#a8a8b0` / `#8d8d96` | primary, secondary, meta |
| `accent` | `#6d4aff` | `#7552ff` | primary button fill, selection |
| `accent-text` | `#5634e8` | `#ad94ff` | links and accent text |
| `success` / `warning` / `danger` / `info` | `#166534` / `#8a4d04` / `#c0262d` / `#1a52b8` | `#4ade80` / `#f5b544` / `#f2777b` / `#6aa8ff` | state text, tinted badges |

**Brand colour.** iLinku's `#8D69FF` is 3.75:1 on white, which is too low for text and for white-on-accent buttons. The UI accent is therefore the deeper `#6D4AFF` (white on it is 5.15:1). In dark mode the fill is `#7552FF` (4.76:1) and accent text is `#AD94FF`.

### Measured contrast (WCAG 2.2 AA needs 4.5:1 for text)

Each cell gives the ratio on `bg` / on `surface-2`.

| Text token | Light | Dark |
|---|---|---|
| `text` | 16.96 / 16.09 | 16.71 / 14.70 |
| `text-2` | 7.40 / 7.02 | 8.28 / 7.28 |
| `text-3` | 5.05 / 4.79 | 5.94 / 5.22 |
| `accent-text` | 6.59 / 6.25 | 7.87 / 6.92 |
| `danger` | 5.65 / 5.36 | 7.17 / 6.30 |
| `success` | 6.83 / 6.47 | 11.22 / 9.86 |
| `warning` | 6.40 / 6.07 | 10.77 / 9.47 |
| `info` | 6.83 / 6.48 | 8.06 / 7.08 |

Tinted badges (`bg-success/12`, `bg-warning/14`…) were checked against their mixed background, and the light tokens were darkened until they passed. axe runs on every screen in both schemes in `tests/e2e/a11y.spec.ts`.

## Typography

- **Heebo Variable**: Hebrew and Latin UI text, self-hosted through `@fontsource-variable` (no Google Fonts request).
- **JetBrains Mono Variable**: keyboard hints, tokens, code.
- The scale is deliberately small and dense, with 14px body text:

| Token | Size / line height | Used for |
|---|---|---|
| `2xs` | 11 / 16 | counters |
| `xs` | 12 / 16 | badges, meta |
| `sm` | 13 / 20 | secondary text |
| `base` | 14 / 22 | body |
| `md` | 15 / 24 | inputs on mobile, titles in cards |
| `lg` | 17 / 26 | section titles |
| `xl` | 20 / 28 | dialog titles |
| `2xl` | 24 / 32 | page titles |
| `3xl` | 30 / 38 | dashboard hero |

- Below 640px every input, textarea and select is forced to 16px, so iOS Safari doesn't zoom into a field on focus.

## Layout

- **Desktop:** a sticky 240px sidebar on the right (RTL start). Content padding is 16 / 24 / 40px by breakpoint.
- **Mobile:** a top bar (menu, brand, search, add) and a bottom quick-nav with a central capture button. Bottom padding respects `env(safe-area-inset-bottom)`.
  - Content comes first. Page headers shrink below 640px (20px title, 13px description). Page actions the global + already covers are hidden. The result count shares the sort row. On a Pixel 7 the first card of "כל המשאבים" starts at 32% of the viewport.
- **Grid:** cards at 3 / 2 / 1 columns. The preview aspect ratio is 16:8. The favicon fallback sits on a dotted surface, so missing previews still look intentional.
- **Spacing:** 4px base. Cards use 14px padding, sections are 32–40px apart.
- **Radius:** 6 for controls, 8 for inputs, 12 for cards, 16 for dialogs.

## Components

- **Primitives:** Radix (via the `radix-ui` package), styled in `src/components/ui`. Includes Dialog, AlertDialog (confirmations), DropdownMenu, Popover, Tooltip, Switch, Tabs and a segmented control. `cmdk` drives the palette and the pickers. Sonner shows toasts, with an undo action on every destructive change.
- **Buttons:** primary / secondary / ghost / danger / link, in sizes sm, md, lg and icon. Every icon-only button has an `aria-label`. Hit targets are at least 24×24 (rating stars included); primary mobile targets are 44px.
- **Badges:** neutral, outline, accent, success, warning, danger, info.
  - Verification: `מאומת` (success, shield), `חלקי` (warning), `לא מאומת` (neutral).
  - Link health: `תקין`, `מפנה`, `שבור`, `חסום`.
- **Empty states:** an icon, one sentence on why the area is empty, and one action.
- **Loading:** skeletons shaped like the real content. `aria-busy` is set on the container.

## Motion

- 120–200ms with `cubic-bezier(0.2, 0.8, 0.2, 1)`.
- Used for dialogs (fade plus 4px rise), popovers, card hover lift (shadow only, no scale) and toast slides.
- `prefers-reduced-motion` turns every animation and transition into an instant change.

## RTL rules

- Use logical properties only (`ps-`, `pe-`, `ms-`, `start-`, `end-`, `text-start`). There is no `left`/`right` in components.
- Direction-bearing icons (arrows, chevrons) are mirrored or chosen per direction. "Back" uses an arrow pointing right.
- URLs, product names, tags and code use the `.ltr` utility (`direction: ltr; unicode-bidi: isolate`). Hebrew text with Latin terms uses `dir="auto"` on user-editable fields.
- Radix gets `Direction.Provider dir="rtl"`, so menus, sliders and tabs flip correctly.
