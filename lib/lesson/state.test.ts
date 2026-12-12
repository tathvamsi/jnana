import { describe, expect, test } from "vitest";
import { compile } from "./compile";
import { applyEdit, resolveEdit, type Files } from "./edits";
import { busyScript, exampleScript } from "./fixtures";
import type { LessonScript } from "./script";
import { SNAPSHOT_INTERVAL_MS, stateAt } from "./state";
import type { Timeline } from "./timeline";

/** Plays from the start with no snapshots, as the reference. */
function playTo(timeline: Timeline, ms: number) {
  const files = new Map(timeline.files.map((f) => [f.path, f.content]));
  const cursors = new Map<string, number>();
  let activeFile = timeline.files[0].path;
  for (const e of timeline.events) {
    if (e.atMs > ms) break;
    if (e.type !== "insert" && e.type !== "delete" && e.type !== "open") continue;
    activeFile = e.file;
    if (e.type === "open") continue;
    const [from, to, text] =
      e.type === "insert" ? [e.offset, e.offset, e.text] : [e.from, e.to, ""];
    const content = files.get(e.file)!;
    files.set(e.file, content.slice(0, from) + text + content.slice(to));
    cursors.set(e.file, from + text.length);
  }
  return { files, activeFile, cursor: cursors.get(activeFile) ?? 0 };
}

/** What the files should be once every edit step is done. */
function finalFiles(script: LessonScript): Files {
  let files: Files = new Map(script.files.map((f) => [f.path, f.content]));
  for (const step of script.steps) {
    if (step.kind !== "type" && step.kind !== "replace") continue;
    const resolved = resolveEdit(files, step);
    if (resolved.ok) files = applyEdit(files, resolved.edit);
  }
  return files;
}

describe.each([
  ["example", exampleScript],
  ["busy", busyScript],
])("stateAt (%s lesson)", (_name, script) => {
  const timeline = compile(script);
  const at = (ms: number) => stateAt(timeline, script.files, ms);

  // Every moment the state can change, just before it, and snapshot edges.
  const times = [
    ...timeline.events.flatMap((e) => [e.atMs - 1, e.atMs]),
    ...Array.from({ length: Math.ceil(timeline.durationMs / SNAPSHOT_INTERVAL_MS) }, (_, i) => [
      i * SNAPSHOT_INTERVAL_MS - 1,
      i * SNAPSHOT_INTERVAL_MS,
      i * SNAPSHOT_INTERVAL_MS + 1,
    ]).flat(),
    timeline.durationMs,
  ].sort((a, b) => a - b);

  test("matches playing from the start, seeking forward", () => {
    for (const ms of times) expect(at(ms)).toEqual(playTo(timeline, Math.max(0, ms)));
  });

  test("matches playing from the start, seeking backward", () => {
    for (const ms of [...times].reverse()) {
      expect(at(ms)).toEqual(playTo(timeline, Math.max(0, ms)));
    }
  });

  test("matches when jumping around, and on a cold cache", () => {
    for (let i = 0; i < times.length; i += 7) {
      const ms = times[(i * 31) % times.length];
      const expected = playTo(timeline, Math.max(0, ms));
      expect(at(ms)).toEqual(expected);
      expect(stateAt({ ...timeline }, script.files, ms)).toEqual(expected);
    }
  });

  test("ends with the script's final files", () => {
    expect(at(timeline.durationMs).files).toEqual(finalFiles(script));
  });
});

describe("stateAt edges", () => {
  const timeline = compile(busyScript);
  const { files } = busyScript;

  test("covers several snapshots", () => {
    expect(timeline.durationMs).toBeGreaterThan(4 * SNAPSHOT_INTERVAL_MS);
  });

  test("clamps times outside the lesson", () => {
    expect(stateAt(timeline, files, -5)).toEqual(stateAt(timeline, files, 0));
    expect(stateAt(timeline, files, NaN)).toEqual(stateAt(timeline, files, 0));
    expect(stateAt(timeline, files, Infinity)).toEqual(
      stateAt(timeline, files, timeline.durationMs),
    );
  });

  test("returns a copy that cannot corrupt later seeks", () => {
    const first = stateAt(timeline, files, 0);
    (first.files as Map<string, string>).clear();
    expect(stateAt(timeline, files, 0).files.size).toBe(2);
  });

  test("rebuilds snapshots when the starter files differ", () => {
    stateAt(timeline, files, 0);
    const other = files.map((f) => ({ ...f, content: `${f.content}/* mine */\n` }));
    const end = stateAt(timeline, other, timeline.durationMs);
    expect(end.files.get("main.js")).toContain("/* mine */");
  });
});
