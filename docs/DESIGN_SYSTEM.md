# Stream of Time Design System

A single, unified UI specification derived from **Apple Human Interface Guidelines** (base: layout clarity, typography legibility, safe areas, accessibility, and 44pt touch targets) and **Google Material 3** (adaptive 5-tier breakpoints, canonical Navigation Bar -> Navigation Rail -> multi-pane Desktop scaffolds, and a strict single 4pt/8pt spatial scale).

---

## 1. Core Principles

1. **Clarity & Hierarchy (Apple HIG)** — Primary content leads; controls are visually distinct, aligned cleanly, and use progressive disclosure without hiding primary destinations.
2. **One Spatial Scale (Strict 4pt/8pt)** — Never mix spacing scales or use half-step Tailwind spacing utilities (`0.5`, `1.5`, `2.5`, `3.5`) in UI chrome.
3. **One-Tap Source Switching (Adaptive Canonical Layouts)** — Every core study source (`Timeline`, `Bible`, `Quran`, `Study`, `Ask`) stays 1 tap away on mobile and tablet and never disappears on scroll or selection.
4. **Accessible by Default** — Every interactive touch target is at least `44×44px` on `< 840px` (`desk:`), text is never smaller than `12px` in UI chrome, contrast meets WCAG 2.1 AA (`>= 4.5:1`), focus rings stay visible, and dialogs/tablists/radiogroups implement full WAI-ARIA keyboard patterns.

---

## 2. Spacing Scale (Strict 4pt / 8pt — No Half-Steps)

| Token | Value | Usage |
| --- | ---: | --- |
| `0` | 0px | Flush edges, collapsed containers |
| `1` | 4px | Tight inline icon-text micro-pairs, border/rail accents |
| `2` | 8px | Control gaps, compact padding, stacked list rhythm |
| `3` | 12px | Section sub-gaps, control horizontal padding, dense card inset |
| `4` | 16px | Standard mobile viewport margin, header/body padding, section spacing |
| `5` | 20px | Relaxed section breaks |
| `6` | 24px | Desktop modal horizontal padding, major layout separation |
| `8` | 32px | Large structural spacing |
| `10` | 40px | Desktop control height (`min-h-10`) |
| `11` | 44px | Standard mobile touch target (`min-h-11` / `size-11`) |
| `12` | 48px | Bottom tab bar destination height (`min-h-12`) |
| `14` | 56px | Unified top app bar height (`h-14`) and timeline ruler (`RULER_H = 56`) |
| `16` | 64px | Comfortable vertical clearance & bottom scroll padding offsets |

**Banned in UI chrome:** `*-0.5`, `*-1.5`, `*-2.5`, `*-3.5`, and off-grid arbitrary sizes (`h-[52px]`, `0.625rem`, `148px`).

**Documented Geometric Canvas Exceptions (Timeline SVG/Chart only):**
- `src/lib/timeline-layout.ts`: `LANE_H = 26`, `ITEM_H = 22`, `BAND_PAD_Y = 6`, `MIN_BAND_H`.
- `src/components/timeline-map.tsx`: `RULER_H = 56`, `w-[84px]` mobile swimlane rail/corner, hairlines (`w-[1.5px]`, `h-[1.5px]`), `top-[60px]` (`RULER_H + 4px`), `top-[36px]`, `bottom-[3px]` inside 14px SVG stream bar, tightly fitted offsets inside `ITEM_H = 22` span/point bars, and `OffscreenArcIndicators` packed coordinates.
- `RulerSvg` / `RulerCompareOverlay` SVG tick text (`10px`–`11px` vector chart labels).

---

## 3. Typography Scale

**Loaded Typefaces (only loaded weights — zero faux synthesis):**
- Sans (`--font-sans`): **Source Sans 3** — `400`, `500`, `600`, `700`
- Serif (`--font-serif`): **Source Serif 4** — `400`, `400-italic`, `600`, `600-italic`, `700`
- Arabic (`.font-arabic`): Amiri / Scheherazade New / Traditional Arabic / Geeza Pro / Noto Naskh Arabic (`line-height: 2`)

**Strict Floor:** `12px` (`text-xs leading-4`) across **all** UI chrome. Zero `text-[9px]`, `text-[10px]`, or `text-[11px]` in HTML UI.

| Role | Classes |
| --- | --- |
| Auth / Hero Display (`h1`) | `font-serif text-3xl leading-tight font-semibold` |
| Standalone / Desktop Page Title (`h1`) | `font-serif text-2xl leading-tight font-semibold` |
| Mobile App Bar Title (`h1`) | `font-serif text-lg` or `text-xl leading-tight font-semibold` |
| Dialog / Sheet Title (`h2`) | `font-serif text-xl leading-tight font-semibold medium:text-2xl` |
| Section Heading (`h3`) | `font-serif text-lg leading-snug font-semibold` |
| Eyebrow / Form Group Kicker | `text-xs leading-4 font-semibold tracking-wider text-fg-muted uppercase` |
| Reading Body / Scripture | `text-base leading-relaxed max-w-[68ch]` (scales with `readerPrefs`) |
| Subheadline (Reader Small `@[44rem]`) | `text-subheadline` (`0.9375rem` / `15px` token) |
| Control / List Row | `text-sm leading-5` (`14px`) |
| Badge / Metadata / Caption | `text-xs leading-4` (`12px`) |
| Mobile Form Inputs | `text-base desk:text-sm` (`16px` below `840px` prevents iOS Safari auto-zoom) |
| Numbers / Dates / Stats | Add `tabular-nums` |

---

## 4. Adaptive Breakpoints (Material 3 5-Tier)

| Tier | Token | Range | Navigation & Layout |
| --- | --- | --- | --- |
| Compact | (base) | `< 600px` | Single-pane `MobileShell`; persistent Bottom Tab Bar with **5 core sources** (`Timeline`, `Bible`, `Quran`, `Study`, `Ask`); top-trailing `You` avatar/settings button; bottom-sheet dialogs (`ModalShell`). |
| Medium | `medium:` | `600px–839px` | Single-pane `MobileShell`; persistent Leading Navigation Rail (`w-20`) with **all 6 destinations** (`Timeline`, `Bible`, `Quran`, `Study`, `Ask`, `You`); centered dialogs. |
| Expanded | `desk:` | `840px–1199px` | Desktop `StreamApp`; `TopBar`; Split / Timeline / Bible modes; `StudyDrawer`; dockable/floating `AskPanel`. |
| Large | `large:` | `1200px–1599px` | Desktop `TopBar` shows progressive text labels (`ThemeSwitcher`, etc.); spacious sidebars. |
| Extra-Large | `xlarge:` | `>= 1600px` | Full desktop labels and comfortable multi-pane reading/research. |

- Breakpoint alignment: `desk:` (`52.5rem` = `840px`) matches `StreamApp`'s `(max-width: 839px)` media query.
- **All modals/sheets** transition uniformly at `medium:` (`600px`) via `ModalShell` (no `sm:` vs `desk:` mismatch).

---

## 5. Accessibility & Interaction Standards

- **Touch Targets:**
  - `< 840px` (`desk:`): `>= 44×44px` (`min-h-11`, `size-11`, `min-w-11`) on all buttons, nav items, tabs, toggles, close icons, highlight swatches, and form inputs.
  - `>= 840px`: primary toolbar/dialog controls `min-h-10`–`min-h-11`; dense secondary desktop-only actions `>= 36px` (`min-h-9` / `size-9`).
  - Zero `size-6`, `size-7`, `min-h-6`, or `min-h-7` on interactive UI controls.
- **Contrast & Surfaces:**
  - Text contrast `>= 4.5:1` across `light`, `dark`, and `darker` themes.
  - Visible borders (`--border-default` / `--border-strong`) across all 3 themes.
  - Use semantic tokens (`text-compare`, `border-compare`, `ring-compare`, `shadow-[var(--shadow-dock)]`) instead of raw CSS variable brackets or hardcoded RGBA shadows.
- **Focus & Keyboard:**
  - Preserve global `2px solid var(--accent)` `:focus-visible` outline (`styles.css`); never strip with `focus:outline-none`.
  - Dialogs use `ModalShell` / `useFocusTrap`: `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, optional `aria-describedby`, scroll lock, capture-phase `Escape` with `stopPropagation()`, cyclic Tab trap, and focus restoration.
  - Tablists & Radiogroups use `useRovingGroup`: roving `tabIndex={0 | -1}`, `ArrowLeft`/`ArrowRight`/`ArrowUp`/`ArrowDown`/`Home`/`End`, and synchronized DOM focus.
- **Safe Areas & Motion:**
  - Respect `env(safe-area-inset-top/bottom/left/right)` on shells, bars, rails, sheets, modals, and fullscreen note editor.
  - Respect `prefers-reduced-motion: reduce` for transitions, animations, and scroll behavior.
- **Live Feedback:**
  - Copy confirmations, status notices, streaming chat logs, and error messages expose `role="status"`, `role="alert"`, or `role="log"` with `aria-live="polite"`.
  - All external `target="_blank"` links include screen-reader context (`<span className="sr-only">(opens in new tab)</span>`).
