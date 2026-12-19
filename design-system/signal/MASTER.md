# Signal design system

Signal is CodeScrim's original visual system for a coding-learning workspace. Its visual anchor is a small citron cursor signal: the color appears on primary actions, active navigation, code focus, and learning progress. Everything else stays mineral and quiet.

## Principles

- **Work before decoration.** Keep lesson content, code and next actions visually dominant. Avoid background glows, paper textures and decorative gradients.
- **One action color.** Citron means “act here” or “progress here.” Information and semantic states use their own restrained colors only when needed.
- **Structure with alignment.** Use the app shell, consistent content widths and spacing before adding cards or dividers. Cards mean a distinct item; page sections stay open.
- **Technical, readable type.** Headings have a compact geometric voice, body copy stays neutral, and code uses a purpose-built monospace face.
- **Motion confirms an action.** Keep transitions short and state-driven. Respect reduced motion.

## Color tokens

All component colors come from `themes/signal-tokens.ts`, as light/dark pairs. The generated theme stylesheet is `themes/signal.css`.

| Role | Light | Dark | Usage |
| --- | --- | --- | --- |
| Canvas | `#F3F7F9` | `#101820` | Main application background |
| Sidebar | `#EAF0F4` | `#101820` | Navigation rail and top shell |
| Surface | `#FFFFFF` | `#17232D` | Cards, fields and menus |
| Raised surface | `#EAF0F4` | `#202E39` | Secondary panels, selected states |
| Border | `#D2DDE5` | `#34424D` | Quiet separators |
| Primary text | `#17222B` | `#F2F6F8` | Headings and body copy |
| Secondary text | `#52616D` | `#B2C0C8` | Supporting copy |
| Action / progress | `#D7F36A` | `#D7F36A` | Primary controls, focus and progress |
| Information | `#67C9D6` | `#67C9D6` | Informational states |
| Highlight | `#FF8B77` | `#FF8B77` | Small celebratory details |

Semantic success, warning and error colors are defined in the token source with matching text colors. Control borders meet the non-text contrast target. Text foreground/background combinations are listed in `textPairs` for contrast checks.

Badge meaning is consistent across the product: neutral for availability and metadata, info/mineral for levels and “new” status, citron for active action/progress, success for completed work, warning/error only for those states, and coral for a small highlight such as a milestone.

## Typography

- **Headings:** Manrope, 600–700. Compact, clear, and distinctive at dashboard and course-title sizes.
- **Body:** IBM Plex Sans, 400–600. Neutral rhythm for explanations and lesson instructions.
- **Code and technical metadata:** IBM Plex Mono, 400–600.
- **Language fallback:** Noto Sans Kannada and Noto Sans Devanagari, then system sans-serif.
- **Base scale:** 11 / 13 / 16 / 19 / 23 / 28 / 34 / 41px, with body copy at 16px and 1.5 line height.

Fonts load through `next/font` in `app/layout.tsx` to avoid runtime font requests and reduce layout shift.

## Shape, spacing and interaction

- Cards use 12px corners; controls use 8px; inner elements use 4px; page-level surfaces use 28px.
- Use the shared Astryx spacing scale. Keep aligned page gutters and avoid local one-off spacing values.
- Prefer a 1px token border over heavy shadows. Elevation is reserved for overlays and menus.
- Focus is a visible 2px citron outline with offset. Icon-only controls need accessible labels and at least a 44px interaction target on touch layouts.
- Interaction transitions use 150–200ms. Reduced-motion preferences remove nonessential transitions.
- Dark is the default; light and system choices continue to use the same semantic roles.

## Components and source of truth

- `themes/signal.theme.mts`: Astryx typography, radii and component overrides.
- `themes/signal-tokens.ts`: palette pairs, semantic roles and contrast pairs.
- `themes/signal.css` and `themes/signal.js`: generated artifacts; rebuild with `npx astryx theme build themes/signal.theme.mts`.
- `components/brand/codescrim-logo.tsx` and `app/icon.svg`: original Signal cursor mark and wordmark.
- `/design`: interactive component and theme showcase.
- `app/lesson/[id]/signal-theme.ts`: CodeMirror syntax theme driven by the same semantic tokens.

Do not add raw palette colors to page styles. Add or adjust semantic roles in the token source, rebuild the theme, and review both color modes.
