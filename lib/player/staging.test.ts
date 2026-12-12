import { describe, expect, it } from "vitest";
import type { TimelineEvent } from "@/lib/lesson/timeline";
import { clickingAt, highlightAt, pointerAt } from "./staging";

const events: TimelineEvent[] = [
  { atMs: 1000, type: "pointer", target: { file: "a.js", from: 0, to: 3 }, glideMs: 400, click: false },
  { atMs: 2000, type: "highlight", file: "a.js", from: 4, to: 9, durationMs: 1500 },
  { atMs: 5000, type: "pointer", target: { ui: "run" }, glideMs: 400, click: true },
  { atMs: 6000, type: "highlight", file: "a.js", from: 0, to: 5, durationMs: 500 },
  { atMs: 6200, type: "delete", file: "a.js", from: 0, to: 5 },
];
const timeline = { events };

describe("pointerAt", () => {
  it("is null before the first move, then the latest one", () => {
    expect(pointerAt(timeline, 999)).toBeNull();
    expect(pointerAt(timeline, 3000)?.target).toEqual({ file: "a.js", from: 0, to: 3 });
    expect(pointerAt(timeline, 5000)?.target).toEqual({ ui: "run" });
  });
  it("rings a click only after the pointer arrives", () => {
    const click = pointerAt(timeline, 5000)!;
    expect(clickingAt(click, 5200)).toBe(false);
    expect(clickingAt(click, 5500)).toBe(true);
    expect(clickingAt(click, 6000)).toBe(false);
    expect(clickingAt(pointerAt(timeline, 1500)!, 1500)).toBe(false);
  });
});

describe("highlightAt", () => {
  it("lasts for its duration, in its file", () => {
    expect(highlightAt(timeline, "a.js", 1999)).toBeNull();
    expect(highlightAt(timeline, "a.js", 2000)).toEqual({ from: 4, to: 9 });
    expect(highlightAt(timeline, "a.js", 3499)).toEqual({ from: 4, to: 9 });
    expect(highlightAt(timeline, "a.js", 3500)).toBeNull();
    expect(highlightAt(timeline, "b.js", 2500)).toBeNull();
  });
  it("ends when the text it marks is edited", () => {
    expect(highlightAt(timeline, "a.js", 6100)).toEqual({ from: 0, to: 5 });
    expect(highlightAt(timeline, "a.js", 6300)).toBeNull();
  });
});
