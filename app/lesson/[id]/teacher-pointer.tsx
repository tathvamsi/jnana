"use client";

import type { EditorView } from "@codemirror/view";
import { useLayoutEffect, useRef } from "react";
import type { TimelineEvent } from "@/lib/lesson/timeline";

type Pointer = Extract<TimelineEvent, { type: "pointer" }>;

interface Props {
  pointer: Pointer | null;
  /** Whether the pointer is just now doing a click. */
  clicking: boolean;
  /** The file the editor is showing, since text in another file cannot be pointed at. */
  activeFile: string;
  getView: () => EditorView | null;
  visible: boolean;
}

/** The teacher's pointer: glides to text in the editor or to a button, and clicks when asked. */
export function TeacherPointer({ pointer, clicking, activeFile, getView, visible }: Props) {
  const node = useRef<HTMLDivElement>(null);

  // Measured after every render, because typing and scrolling move text under the pointer.
  // The element is moved directly, so that no state is set while the player ticks.
  useLayoutEffect(() => {
    const el = node.current;
    if (!el) return;
    let at: { x: number; y: number } | null = null;
    if (pointer && visible) {
      const { target } = pointer;
      if ("ui" in target) {
        const box = document.querySelector(`[data-ui="${target.ui}"]`)?.getBoundingClientRect();
        if (box && box.width > 0) at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      } else if (target.file === activeFile) {
        const view = getView();
        const coords = view?.coordsAtPos(Math.min(target.from, view.state.doc.length));
        if (coords) at = { x: coords.left, y: (coords.top + coords.bottom) / 2 };
      }
    }
    el.hidden = at === null;
    if (at) el.style.transform = `translate(${at.x}px, ${at.y}px)`;
    el.style.transitionDuration = `${pointer?.glideMs ?? 0}ms`;
  });

  return (
    <div ref={node} className="pl-pointer" aria-hidden="true" hidden>
      <svg width="22" height="22" viewBox="0 0 22 22">
        <path d="M3 2 L3 17 L7 13 L10 20 L13 19 L10 12 L16 12 Z" />
      </svg>
      {clicking && pointer && <span key={pointer.atMs} className="pl-ring" />}
    </div>
  );
}
