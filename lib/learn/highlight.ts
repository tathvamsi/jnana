/** Splits code into coloured pieces, using the same lezer parsers CodeMirror uses, so a preview reads like the editor. */
import { parser as css } from "@lezer/css";
import { parser as html } from "@lezer/html";
import { highlightTree, tagHighlighter, tags as t } from "@lezer/highlight";
import { parser as javascript } from "@lezer/javascript";
import type { Parser } from "@lezer/common";

export type Kind = "keyword" | "string" | "number" | "comment" | "name" | "punct";
export interface Piece { text: string; kind?: Kind }

const highlighter = tagHighlighter([
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.operatorKeyword, t.tagName, t.self], class: "keyword" },
  { tag: [t.string, t.special(t.string), t.regexp, t.attributeValue], class: "string" },
  { tag: [t.number, t.bool, t.null, t.atom, t.unit], class: "number" },
  { tag: [t.comment, t.lineComment, t.blockComment], class: "comment" },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.propertyName, t.attributeName, t.typeName, t.className], class: "name" },
  { tag: [t.operator, t.punctuation, t.bracket], class: "punct" },
]);

const PARSERS: Record<string, Parser> = { js: javascript, mjs: javascript, jsx: javascript, ts: javascript, css, html };

export function highlight(code: string, file: string): Piece[] {
  const parse = PARSERS[file.split(".").pop()?.toLowerCase() ?? ""];
  if (!parse) return [{ text: code }];
  const pieces: Piece[] = [];
  let at = 0;
  highlightTree(parse.parse(code), highlighter, (from, to, classes) => {
    if (from > at) pieces.push({ text: code.slice(at, from) });
    pieces.push({ text: code.slice(from, to), kind: classes as Kind });
    at = to;
  });
  if (at < code.length) pieces.push({ text: code.slice(at) });
  return pieces;
}
