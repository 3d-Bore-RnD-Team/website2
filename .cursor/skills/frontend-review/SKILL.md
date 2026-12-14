---
name: code-frontend
description: Review front-end UI against mathematical and optical design contracts: 4px/8px spacing, concentric radii, type scale, OKLCH color, contrast, Fitts targets and motion physics. Use when the UI looks slightly off, when polishing a page or component, or when you want deterministic front-end quality instead of taste adjectives.
argument-hint: "[path-or-glob] [focus: layout|type|optical|color|motion|full] [mode: review|apply]"
---

# Mathematical front-end review

Arguments: $ARGUMENTS

This skill turns UI taste into numeric contracts. Prefer measurable rules over adjectives such as "clean", "balanced" or "modern".

## 1. Collect the inputs

Ask only for inputs that are missing, in one message.

| Input | Source | Default |
| --- | --- | --- |
| Target | Path, glob, URL or open files in the arguments or chat | Current front-end files under review. Do not continue with no target. |
| Focus | `layout`, `type`, `optical`, `color`, `motion` or `full` in the arguments | `full` |
| Mode | `review` or `apply` in the arguments | `review` |
| Design tokens | Project theme, CSS variables or Tailwind config if present | Use project tokens when they already sit on the contracts below |

In `review` mode, change no product files. In `apply` mode, fix only failures the user approved from the review report.

## 2. Hard contracts

Judge every target against these rules. A rule passes only with evidence from code, computed styles or a screenshot. Mark unverified checks `not verified`.

### 2.1 Geometry, spacing and layout

| ID | Contract | Pass when |
| --- | --- | --- |
| L1 | Concentric radius | Nested corners share an arc center: `R_inner = max(0, R_outer - P)`, where `P` is the padding between them |
| L2 | 4px / 8px grid | Every padding, margin, gap and fixed component height is a multiple of `4`. Prefer `4` / `8` / `12` for micro-spacing and `16` / `24` / `32` / `48` / `64` for layout blocks. Reject values such as `13px` or `22px` |
| L3 | Proximity inequality | Inside a component, `P_internal < G_external` to unrelated siblings. Label-to-control gap is smaller than field-to-field gap. Keep both on the 4px grid (for example `4` vs `16` or `8` vs `24`) |
| L4 | Asymmetric button padding | Horizontal padding is `1.5×` to `2×` vertical padding (for example `8px 16px` or `10px 20px`). Equal four-side padding on single-line text buttons fails |
| L5 | Explicit media ratio | Media containers set CSS `aspect-ratio` (`16/9`, `4/3`, `1/1` or `4/5`) and `object-fit: cover` when cropped |

### 2.2 Typographic math and rhythm

| ID | Contract | Pass when |
| --- | --- | --- |
| T1 | Modular type scale | Heading sizes follow `S_n = S_0 × r^n` from one base size. Use `r` in `1.125`–`1.200` for dense product UI and `1.250`–`1.333` for marketing |
| T2 | Inverse line-height and tracking | Larger type uses tighter `line-height` and `letter-spacing`. Body `14px`–`16px`: `line-height` `1.5`–`1.6`, tracking `0`. Headings `24px`–`64px`: `line-height` `1.05`–`1.25`, tracking `-0.02em` to `-0.04em`. Uppercase micro-labels `10px`–`12px`: tracking `+0.04em` to `+0.08em` |
| T3 | Line measure | Readable prose blocks cap at `45ch`–`75ch`. Prefer `max-width: 65ch` |
| T4 | Fluid display type | Display headings that must span viewports use `clamp(min, preferred, max)` instead of hard breakpoint jumps only |
| T5 | Tabular numerals | Tables, counters, prices and timers use `font-variant-numeric: tabular-nums` |

### 2.3 Optical corrections

| ID | Contract | Pass when |
| --- | --- | --- |
| O1 | Optical center | Asymmetric icons (for example a play triangle in a circle) are shifted `1px`–`2px` toward their visual mass, not only geometrically centered |
| O2 | Overshoot | Circles, rounded glyphs and pills that must match adjacent squares are scaled about `5%`–`8%` larger, or otherwise optically equalized |
| O3 | Icon-to-text | Inline icons are `1.125×`–`1.25×` the text size. Stroke weight tracks the font stem (`~1.5px` at weight `400`, `~2px` at `500`–`600`) |
| O4 | Vertical trim | Tight pills and badges trim uneven font leading with `text-box-trim: trim-both; text-box-edge: cap alphabetic;` when supported, or with a `1px` padding correction. If unsupported in the target browsers, record `not verified` / progressive enhancement and still check visual centering |

### 2.4 Color, contrast and depth

| ID | Contract | Pass when |
| --- | --- | --- |
| C1 | OKLCH palette | Theme colors are defined in `oklch(L C H)` (or tokens that compile to OKLCH). Equal `L` means equal perceived lightness across hues |
| C2 | Contrast | Body text meets at least `4.5:1` WCAG 2.x contrast. Large text and interactive borders meet at least `3:1`. Prefer measured ratios or APCA over eyeballing |
| C3 | Tinted neutrals | Neutrals are not pure `#000000` / flat gray hexes. Background and border grays carry chroma about `0.005`–`0.015` of the brand hue in OKLCH |
| C4 | Dark elevation | Dark mode hierarchy uses surface lightness steps of about `+3%` to `+5% L` per level, plus subtle `1px` borders around `rgba(255,255,255,0.08)`–`0.12`. Do not rely on drop shadows alone |
| C5 | Layered shadows | Light-mode elevation uses at least two shadow layers: a tight contact shadow (`1px`–`2px` offset, low blur) and a soft ambient shadow whose vertical offset is about half the blur (for example `0 8px 16px`), opacity `0.04`–`0.12` |

### 2.5 Ergonomics and motion

| ID | Contract | Pass when |
| --- | --- | --- |
| M1 | Fitts targets | Interactive hit areas are at least `44×44px` on touch and `32px`–`40px` tall on desktop. Visual size may be smaller only if padding or an invisible hit-area expands the target |
| M2 | Button minima | Primary text buttons are at least `36px` tall on desktop and `44px` on touch, while still obeying L4 |
| M3 | No linear UI motion | UI transitions do not use `linear`. Entrances use steep ease-out such as `cubic-bezier(0.22, 1, 0.36, 1)`. Exits use faster ease-in |
| M4 | Distance-scaled duration | Hover/toggle `100ms`–`150ms`. Dropdown/modal `200ms`–`300ms`. Routine UI motion never exceeds `400ms` |

## 3. Run the review

1. Locate the target styles and components. Prefer design tokens and shared primitives over one-off page CSS.
2. Check only the focus set:

| Focus | Rule IDs |
| --- | --- |
| `full` | All |
| `layout` | L1–L5 |
| `type` | T1–T5 |
| `optical` | O1–O4 |
| `color` | C1–C5 |
| `motion` | M1–M4 |

3. For each rule, record `pass`, `fail` or `not verified` with a file path and the observed value.
4. If the project already defines tokens that satisfy a contract, mark `pass` and cite the token. Do not invent a parallel spacing or type system.
5. Do not fail a screen for brand choices outside these contracts (illustration style, copy voice, marketing layout concept) unless they break a numbered rule.

## 4. Report format

Give the user:

1. Scope: target paths and focus.
2. Scoreboard:

| ID | Result | Evidence | Fix |
| --- | --- | --- | --- |
| L2 | fail | `Card.tsx` gap `13px` | `gap: 16px` or token `spacing.4` |

3. Ranked fix list, highest leverage first. Prefer shared tokens and primitives over local one-off values.
4. The compact constraint block below, ready to paste into a project `AGENTS.md` or rules file if the user asks to lock the contracts in.
5. What you did not open or could not measure.

### Constraint block

```markdown
## UI Mathematical Constraints
- **Spacing:** Strictly 4px/8px grid. Ensure internal padding < external sibling gap.
- **Radius:** Concentric rule: innerRadius = max(0px, outerRadius - padding).
- **Buttons:** Horizontal padding must be 1.5x–2x vertical padding. Min height 36px (desktop) / 44px (touch).
- **Typography:** Body 14–16px (line-height 1.5–1.6, max-width 65ch). Headings line-height 1.1–1.25 with negative tracking (-0.02em to -0.03em). Use `tabular-nums` for data/metrics.
- **Color:** Define palette in `oklch()`. Keep neutrals subtly tinted (chroma 0.005–0.012). Enforce >= 4.5:1 text contrast.
- **Elevation:** Use multi-layered low-opacity shadows in light mode; use +3–5% lightness increments + 1px low-opacity borders in dark mode.
- **Motion:** No `linear` UI transitions. Use ease-out (150–250ms) for entrances and faster ease-in for exits.
```

## 5. Apply mode

Only after a `review` report, and only when mode is `apply` or the user explicitly approves fixes:

1. Change failed rules in leverage order.
2. Keep edits on the existing token / primitive layer when one exists.
3. Re-check each touched rule and update the scoreboard.
4. Stop. Do not broaden into unrelated refactors.

## 6. Stop

In `review` mode, wait for approval before editing. Never describe progress as lines of code or file counts; report rules passed and failed.
