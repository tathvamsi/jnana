"use client";

import { useRef } from "react";
import { clamp, dragSize, keyDelta } from "@/lib/player/layout";

interface Props {
  /** "vertical" is a vertical bar, dragged left and right to change a width. */
  orientation: "vertical" | "horizontal";
  label: string;
  value: number;
  min: number;
  max: number;
  /** 1 if the panel being sized comes before the handle, -1 if after. */
  direction: 1 | -1;
  onChange: (size: number) => void;
}

export function ResizeHandle({ orientation, label, value, min, max, direction, onChange }: Props) {
  const horizontal = orientation === "vertical";
  const drag = useRef<{ from: number; size: number } | null>(null);

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={orientation}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      className={`pl-handle pl-handle-${orientation}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { from: horizontal ? e.clientX : e.clientY, size: value };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const at = horizontal ? e.clientX : e.clientY;
        onChange(dragSize(drag.current.size, at - drag.current.from, direction, min, max));
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(e) => {
        const delta = keyDelta(e.key, e.shiftKey, horizontal);
        if (delta === null) return;
        e.preventDefault();
        e.stopPropagation();
        onChange(clamp(value + direction * delta, min, max));
      }}
    />
  );
}
