# DESIGN.md — SRC.HUB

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
| `brand` | `#5ec06a` | `#5ec06a` | the logo mark only |
| `accent` / `accent-hover` | `#5ec06a` / `#4fb05c` | `#5ec06a` / `#72cc7d` | primary button fill, selection |
| `accent-fg` | `#0b2410` | `#0b2410` | text and icons on accent fills |
| `accent-subtle` | `#e9f7eb` | `#12261a` | selected rows, tinted backgrounds |
| `accent-text` / `ring` | `#237a32` / `#237a32` | `#7fd48a` / `#5ec06a` | links, accent text, focus ring |
| `success` / `warning` / `danger` / `info` | `#0f766e` / `#8a4d04` / `#c0262d` / `#1a52b8` | `#2dd4bf` / `#f5b544` / `#f2777b` / `#6aa8ff` | state text, tinted badges |

**Brand colour.** The SRC.HUB logo green `#5EC06A` is the accent fill in both schemes. White on it is only 2.28:1, so text on green fills is the near-black green `#0B2410` (7.24:1; 6.04:1 on the light hover, 8.36:1 on the dark hover). As text on light surfaces the green is too pale (2.18:1), so light-mode links and the focus ring use the deeper `#237A32`; dark mode uses `#7FD48A`. `success` moved to teal (`#0F766E` / `#2DD4BF`) so verified and healthy states no longer read as the same green as selection. The accent never decorates: no glows or tinted gradients; one green fill per screen at most.

### Measured contrast (WCAG 2.2 AA needs 4.5:1 for text)

Each cell gives the ratio on `bg` / on `surface-2`.

| Text token | Light | Dark |
|---|---|---|
| `text` | 16.96 / 16.09 | 16.71 / 14.70 |
| `text-2` | 7.40 / 7.02 | 8.28 / 7.28 |
| `text-3` | 5.05 / 4.79 | 5.94 / 5.22 |
| `accent-text` | 5.15 / 4.89 | 10.88 / 9.56 |
| `accent-fg` on `accent` | 7.24 | 7.24 |
| `danger` | 5.65 / 5.36 | 7.17 / 6.30 |
| `success` | 5.24 / 4.97 | 10.50 / 9.23 |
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

- **Desktop:** a sticky 240px sidebar on the right (RTL start), and a 56px top bar over the content: the search field (opens ⌘K) at the start and the SRC.HUB logo at the physical left (RTL end). The local-mode notice lives in the sidebar footer on desktop. Content padding is 16 / 24 / 40px by breakpoint.
- **Mobile:** a top bar (menu, search, add, then the logo at the physical left) and a bottom quick-nav with a central capture button. Bottom padding respects `env(safe-area-inset-bottom)`.
  - Content comes first. Page headers shrink below 640px (20px title, 13px description). Page actions the global + already covers are hidden. The result count shares the sort row. On a Pixel 7 the first card of "כל המשאבים" starts at 32% of the viewport.
- **Resource views:** a dense table is the default (the list on phones); cards are a toggle. A resource page opens in read mode, and an explicit עריכה button switches to the form.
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
