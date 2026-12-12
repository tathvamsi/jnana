import { defineTheme } from "@astryxdesign/core/theme";
import { nilaTokens } from "./nila-tokens";

/**
 * Nila, Jnana's theme. Colours live in nila-tokens.ts (tested for WCAG AA).
 * Fonts come from next/font in app/layout.tsx, which sets --font-geist-sans, --font-geist-mono,
 * --font-kannada and --font-devanagari on <body>.
 */
export const nila = defineTheme({
  name: "nila",
  typography: {
    scale: { base: 16, ratio: 1.25 },
    body: { family: "var(--font-geist-sans)", fallbacks: "var(--font-kannada), var(--font-devanagari), system-ui, sans-serif" },
    heading: { family: "var(--font-geist-sans)", fallbacks: "var(--font-kannada), var(--font-devanagari), system-ui, sans-serif" },
    code: { family: "var(--font-geist-mono)", fallbacks: "ui-monospace, monospace" },
  },
  // Medium rounding, not pill-shaped: inner 4px, controls 8px, cards 12px, page surfaces 28px.
  radius: { base: 4, multiplier: 1 },
  tokens: nilaTokens as never,
});

export const colorModes = ["light", "dark"];
