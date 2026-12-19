import { defineTheme } from "@astryxdesign/core/theme";
import { signalTokens } from "./signal-tokens";

/**
 * Signal: a focused, technical workspace with mineral surfaces and citron action cues.
 * The source of truth for colors is signal-tokens.ts; fonts are loaded in app/layout.tsx.
 */
export const signal = defineTheme({
  name: "signal",
  typography: {
    scale: { base: 16, ratio: 1.2 },
    body: { family: "var(--font-ibm-plex-sans)", fallbacks: "var(--font-kannada), var(--font-devanagari), system-ui, sans-serif" },
    heading: { family: "var(--font-manrope)", fallbacks: "var(--font-kannada), var(--font-devanagari), system-ui, sans-serif" },
    code: { family: "var(--font-ibm-plex-mono)", fallbacks: "ui-monospace, monospace" },
  },
  // Compact geometry: 4px inner, 8px controls, 12px cards, 28px page surfaces.
  radius: { base: 4, multiplier: 1 },
  tokens: signalTokens as never,
  components: {
    button: {
      base: { borderRadius: "var(--radius-element)", fontWeight: "var(--font-weight-semibold)" },
      "variant:primary": { boxShadow: "none" },
    },
    card: { base: { borderRadius: "var(--radius-container)", borderWidth: "1px", boxShadow: "none" } },
    badge: {
      base: { borderRadius: "var(--radius-full)", fontWeight: "var(--font-weight-semibold)", whiteSpace: "nowrap" },
      "variant:neutral": { backgroundColor: "var(--color-background-muted)", color: "var(--color-text-secondary)" },
      "variant:orange": { backgroundColor: "var(--color-accent-muted)", color: "var(--color-text-accent)" },
      "variant:info": { backgroundColor: "var(--color-background-info)", color: "var(--color-text-info)" },
      "variant:blue": { backgroundColor: "var(--color-background-info)", color: "var(--color-text-info)" },
      "variant:cyan": { backgroundColor: "var(--color-background-info)", color: "var(--color-text-info)" },
      "variant:teal": { backgroundColor: "var(--color-background-info)", color: "var(--color-text-info)" },
      "variant:green": { backgroundColor: "var(--color-background-success)", color: "var(--color-text-success)" },
      "variant:success": { backgroundColor: "var(--color-background-success)", color: "var(--color-text-success)" },
      "variant:yellow": { backgroundColor: "var(--color-background-warning)", color: "var(--color-text-warning)" },
      "variant:warning": { backgroundColor: "var(--color-background-warning)", color: "var(--color-text-warning)" },
      "variant:red": { backgroundColor: "var(--color-background-error)", color: "var(--color-text-error)" },
      "variant:error": { backgroundColor: "var(--color-background-error)", color: "var(--color-text-error)" },
      "variant:pink": { backgroundColor: "var(--color-background-highlight)", color: "var(--color-text-highlight)" },
    },
    "text-input": {
      base: { borderRadius: "var(--radius-element)", backgroundColor: "var(--color-background-surface)" },
      readonly: {
        backgroundColor: "var(--color-background-surface)",
        color: "var(--color-text-secondary)",
        opacity: "1",
      },
    },
    "side-nav": { base: { backgroundColor: "var(--color-background-sidebar)" } },
    "side-nav-item": {
      selected: {
        backgroundColor: "var(--color-background-surface)",
        color: "var(--color-text-primary)",
        boxShadow: "inset 2px 0 0 var(--color-accent)",
      },
    },
  },
});

export const colorModes = ["light", "dark"];
