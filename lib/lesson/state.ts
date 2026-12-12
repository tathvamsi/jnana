/** The teacher's editor state at any time of a Timeline. */
import { applyEdit, type Files } from "./edits";
import type { LessonFile } from "./script";
import type { Timeline, TimelineEvent } from "./timeline";

export interface EditorState {
  files: Files;
  activeFile: string;
  /** Offset in the active file, in UTF-16 code units. */
  cursor: number;
  /** Whether the teacher has the preview panel open. */
  previewOpen: boolean;
}

export const SNAPSHOT_INTERVAL_MS = 5000;

interface Position {
  files: Files;
  activeFile: string;
  /** Each file keeps its own cursor. */
  cursors: ReadonlyMap<string, number>;
  previewOpen: boolean;
}

/** The state after every event up to `index * SNAPSHOT_INTERVAL_MS`. */
interface Snapshot extends Position {
  nextEvent: number;
}

const cache = new WeakMap<Timeline, { starter: LessonFile[]; snapshots: Snapshot[] }>();

/**
 * The state after every event with `atMs <= ms`. Snapshots are built on the
 * first call for a timeline, which must not be changed afterwards.
 */
export function stateAt(timeline: Timeline, starterFiles: LessonFile[], ms: number): EditorState {
  const time = ms > 0 ? Math.min(ms, timeline.durationMs) : 0;
  const snapshots = snapshotsFor(timeline, starterFiles);
  const snapshot = snapshots[Math.floor(time / SNAPSHOT_INTERVAL_MS)];

  let position: Position = snapshot;
  const { events } = timeline;
  for (let i = snapshot.nextEvent; i < events.length && events[i].atMs <= time; i++) {
    position = apply(position, events[i]);
  }

  return {
    files: new Map(position.files),
    activeFile: position.activeFile,
    cursor: position.cursors.get(position.activeFile) ?? 0,
    previewOpen: position.previewOpen,
  };
}

function snapshotsFor(timeline: Timeline, starterFiles: LessonFile[]): Snapshot[] {
  const cached = cache.get(timeline);
  if (cached && sameFiles(cached.starter, starterFiles)) return cached.snapshots;

  let position: Position = {
    files: new Map(starterFiles.map((f) => [f.path, f.content])),
    activeFile: starterFiles[0].path,
    cursors: new Map(),
    previewOpen: timeline.previewOpenAtStart,
  };
  const snapshots: Snapshot[] = [];
  const { events, durationMs } = timeline;
  let next = 0;
  for (let at = 0; at <= durationMs; at += SNAPSHOT_INTERVAL_MS) {
    while (next < events.length && events[next].atMs <= at) {
      position = apply(position, events[next++]);
    }
    snapshots.push({ ...position, nextEvent: next });
  }

  cache.set(timeline, { starter: starterFiles.map((f) => ({ ...f })), snapshots });
  return snapshots;
}

function apply(position: Position, event: TimelineEvent): Position {
  switch (event.type) {
    case "open":
      return { ...position, activeFile: event.file };
    case "insert":
      return edit(position, event.file, event.offset, event.offset, event.text);
    case "delete":
      return edit(position, event.file, event.from, event.to, "");
    case "preview":
      return { ...position, previewOpen: event.open };
    case "run":
    case "challenge-start":
    case "pointer":
    case "highlight":
    case "scroll":
      return position;
  }
}

function edit(position: Position, file: string, from: number, to: number, insert: string): Position {
  return {
    files: applyEdit(position.files, { file, from, to, insert }),
    activeFile: file,
    cursors: new Map(position.cursors).set(file, from + insert.length),
    previewOpen: position.previewOpen,
  };
}

function sameFiles(a: LessonFile[], b: LessonFile[]): boolean {
  return a.length === b.length && a.every((f, i) => f.path === b[i].path && f.content === b[i].content);
}
