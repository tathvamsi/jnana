/** What the teacher's pointer and highlights are doing at a moment of the lesson. Pure, so it can be tested. */
import type { PointerTarget, Timeline, TimelineEvent } from "@/lib/lesson/timeline";

type Pointer = Extract<TimelineEvent, { type: "pointer" }>;
type Highlight = Extract<TimelineEvent, { type: "highlight" }>;

/** The last pointer move at or before `ms`, or null before the first one. */
export function pointerAt(timeline: Pick<Timeline, "events">, ms: number): Pointer | null {
  return (timeline.events.findLast((e) => e.type === "pointer" && e.atMs <= ms) as Pointer | undefined) ?? null;
}

/**
 * Whether a click ring shows: for a short moment after the glide ends.
 * (The event's time is when the glide starts.)
 */
export function clickingAt(pointer: Pointer, ms: number, ringMs = 450): boolean {
  const arrives = pointer.atMs + pointer.glideMs;
  return pointer.click && ms >= arrives && ms < arrives + ringMs;
}

/**
 * The range of `file` that is highlighted at `ms`, or null. A highlight ends at its own time,
 * or as soon as the file is typed in, because its offsets would then be out of date.
 */
export function highlightAt(
  timeline: Pick<Timeline, "events">,
  file: string,
  ms: number,
): { from: number; to: number } | null {
  const found = timeline.events.findLast(
    (e) => e.type === "highlight" && e.file === file && e.atMs <= ms && ms < e.atMs + e.durationMs,
  ) as Highlight | undefined;
  if (!found) return null;
  const edited = timeline.events.some(
    (e) => (e.type === "insert" || e.type === "delete") && e.file === file && e.atMs > found.atMs && e.atMs <= ms,
  );
  // Selecting text to delete it is a highlight too, and it is over once the text goes.
  return edited ? null : { from: found.from, to: found.to };
}

/** The part of the page a pointer target names, or null if it is text in a file. */
export const uiOf = (target: PointerTarget) => ("ui" in target ? target.ui : null);
