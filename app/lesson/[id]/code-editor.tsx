"use client";

import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { Annotation, EditorState, StateEffect, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet } from "@codemirror/view";
import { basicSetup, EditorView } from "codemirror";
import { useEffect, useLayoutEffect, useRef } from "react";
import { signalTheme } from "./signal-theme";

/** Marks changes made by the player, which must not count as learner edits. */
const fromPlayer = Annotation.define<boolean>();

/** The text the teacher is explaining, shown selected. */
const setHighlight = StateEffect.define<{ from: number; to: number } | null>();
const highlightField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(marks, tr) {
    marks = marks.map(tr.changes);
    for (const effect of tr.effects) {
      if (!effect.is(setHighlight)) continue;
      const range = effect.value;
      const end = tr.state.doc.length;
      marks =
        range && range.to > range.from && range.from < end
          ? Decoration.set([Decoration.mark({ class: "cm-teacher-highlight" }).range(range.from, Math.min(range.to, end))])
          : Decoration.none;
    }
    return marks;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const language = (file: string) =>
  file.endsWith(".css") ? css() : file.endsWith(".html") ? html() : /\.(m?js|cjs)$/.test(file) ? javascript() : [];

interface Props {
  /** A new key starts a fresh editor state, with its own undo history. */
  stateKey: string;
  file: string;
  value: string;
  readOnly: boolean;
  /** Where the teacher is typing, if that should be shown. */
  cursor?: number;
  /** The range the teacher has marked, if any. */
  highlight?: { from: number; to: number } | null;
  /** Called with the editor's view, and with null when it is gone. */
  onView?: (view: EditorView | null) => void;
  onChange: (value: string) => void;
}

export function CodeEditor({ stateKey, file, value, readOnly, cursor, highlight = null, onView, onChange }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const key = useRef("");
  const change = useRef(onChange);

  useEffect(() => {
    change.current = onChange;
  });

  // Declared before the effect that fills the view, so that it runs first.
  useLayoutEffect(() => {
    const editor = new EditorView({ parent: host.current! });
    view.current = editor;
    onView?.(editor);
    return () => {
      onView?.(null);
      editor.destroy();
      key.current = "";
    };
  }, []);

  useLayoutEffect(() => {
    const editor = view.current;
    if (!editor) return;
    if (key.current !== stateKey) {
      key.current = stateKey;
      editor.setState(
        EditorState.create({
          doc: value,
          extensions: [
            basicSetup,
            signalTheme,
            highlightField,
            EditorView.lineWrapping,
            language(file),
            EditorState.readOnly.of(readOnly),
            EditorView.contentAttributes.of({ "aria-label": `Code editor, ${file}` }),
            EditorView.updateListener.of((update) => {
              if (!update.docChanged) return;
              if (update.transactions.some((t) => t.annotation(fromPlayer))) return;
              change.current(update.state.doc.toString());
            }),
          ],
        }),
      );
    }

    const old = editor.state.doc.toString();
    let from = 0;
    while (from < old.length && old[from] === value[from]) from++;
    let end = 0;
    const max = Math.min(old.length, value.length) - from;
    while (end < max && old[old.length - 1 - end] === value[value.length - 1 - end]) end++;
    const changes =
      old === value
        ? undefined
        : { from, to: old.length - end, insert: value.slice(from, value.length - end) };
    const anchor = cursor === undefined ? undefined : Math.min(cursor, value.length);
    if (!changes && anchor === undefined) return;
    editor.dispatch({
      changes,
      selection: anchor === undefined ? undefined : { anchor },
      scrollIntoView: anchor !== undefined,
      annotations: fromPlayer.of(true),
    });
  }, [stateKey, file, value, readOnly, cursor]);

  // After the state is set, so that a new file starts with its own marks.
  const from = highlight?.from;
  const to = highlight?.to;
  useEffect(() => {
    view.current?.dispatch({
      effects: setHighlight.of(from === undefined || to === undefined ? null : { from, to }),
      annotations: fromPlayer.of(true),
    });
  }, [stateKey, value, from, to]);

  return <div ref={host} className="h-full [&_.cm-editor]:h-full" />;
}
