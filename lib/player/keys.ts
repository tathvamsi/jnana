/** The player's keyboard shortcuts. */
export type Shortcut = "toggle" | "back" | "forward";

export const SKIP_MS = 10_000;

const KEYS: Record<string, Shortcut> = { " ": "toggle", ArrowLeft: "back", ArrowRight: "forward" };

export interface KeyPress {
  key: string;
  modified: boolean;
  repeat: boolean;
  /** What has focus: somewhere to type, another control, or neither. */
  focus: "typing" | "control" | "other";
}

/** Null if the key should keep its normal behaviour. */
export function shortcut({ key, modified, repeat, focus }: KeyPress): Shortcut | null {
  const action = Object.hasOwn(KEYS, key) ? KEYS[key] : null;
  if (!action || modified || focus === "typing") return null;
  // A button, checkbox or list reached with the keyboard keeps its own keys.
  if (focus === "control") return null;
  // Holding space must not flicker between play and pause.
  return action === "toggle" && repeat ? null : action;
}

export function focusKind(element: Element | null): KeyPress["focus"] {
  if (!element) return "other";
  // The read-only editor is focusable but cannot be typed in.
  if ((element as HTMLElement).isContentEditable) {
    return element.getAttribute("aria-readonly") === "true" ? "other" : "typing";
  }
  if (element.matches("textarea, input:not([type=range]):not([type=checkbox])")) return "typing";
  return element.matches("button, select, a, input[type=checkbox], [role=separator]") ? "control" : "other";
}

/** The ? key, which opens the list of shortcuts. Not while typing. */
export function isHelpKey({ key, ctrlOrMeta, alt, focus }: { key: string; ctrlOrMeta: boolean; alt: boolean; focus: KeyPress["focus"] }) {
  return key === "?" && !ctrlOrMeta && !alt && focus !== "typing";
}

/** Ctrl+S or Cmd+S. */
export const isSaveKey = ({ key, ctrlOrMeta, alt, shift }: { key: string; ctrlOrMeta: boolean; alt: boolean; shift: boolean }) =>
  key.toLowerCase() === "s" && ctrlOrMeta && !alt && !shift;

/** What the shortcut sheet lists. */
export const SHORTCUTS: { keys: string[]; does: string }[] = [
  { keys: ["Space"], does: "Play or pause" },
  { keys: ["←", "→"], does: "Back or forward 10 seconds" },
  { keys: ["Ctrl/⌘", "Enter"], does: "Run your code (when paused)" },
  { keys: ["Ctrl/⌘", "S"], does: "Save your version" },
  { keys: ["?"], does: "Show this list" },
  { keys: ["Esc"], does: "Close this list" },
];
