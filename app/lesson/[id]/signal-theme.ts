/**
 * The Signal editor theme. Every color is a CSS variable (--ed-*, set in player.css
 * from the Astryx theme tokens, so it follows light and dark by itself), so switching theme needs no new editor state.
 */
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";

const view = EditorView.theme({
  "&": { color: "var(--ed-fg)", backgroundColor: "var(--ed-bg)", fontSize: "14px" },
  ".cm-content": { caretColor: "var(--ed-cursor)", fontFamily: "var(--font-family-code), monospace", padding: "12px 0" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--ed-cursor)", borderLeftWidth: "2px" },
  "&.cm-focused": { outline: "none" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
    { backgroundColor: "var(--ed-selection)" },
  ".cm-activeLine": { backgroundColor: "var(--ed-active-line)" },
  ".cm-gutters": { backgroundColor: "var(--ed-bg)", color: "var(--ed-gutter)", border: "none" },
  ".cm-activeLineGutter": { backgroundColor: "var(--ed-active-line)", color: "var(--ed-fg)" },
  ".cm-matchingBracket, &.cm-focused .cm-matchingBracket": { backgroundColor: "var(--ed-selection)", outline: "1px solid var(--ed-keyword)" },
  ".cm-foldPlaceholder": { backgroundColor: "transparent", border: "none", color: "var(--ed-comment)" },
  ".cm-tooltip": { backgroundColor: "var(--color-background-popover)", color: "var(--color-text-primary)", border: "1px solid var(--color-border)" },
  ".cm-scroller": { fontFamily: "var(--font-family-code), monospace", lineHeight: "1.65" },
});

const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.operatorKeyword, t.tagName, t.self], color: "var(--ed-keyword)" },
  { tag: [t.string, t.special(t.string), t.regexp, t.attributeValue], color: "var(--ed-string)" },
  { tag: [t.number, t.bool, t.null, t.atom, t.unit], color: "var(--ed-number)" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "var(--ed-comment)", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.propertyName, t.attributeName], color: "var(--ed-fn)" },
  { tag: [t.typeName, t.className], color: "var(--ed-fn)", fontWeight: "600" },
  { tag: [t.operator, t.punctuation, t.bracket], color: "var(--ed-punct)" },
  { tag: t.invalid, color: "var(--color-text-error)" },
]);

export const signalTheme = [view, syntaxHighlighting(highlight)];
