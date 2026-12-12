import { describe, expect, test } from "vitest";
import { clipId, compile, estimateSpeechMs, TIMING } from "./compile";
import { busyScript } from "./fixtures";
import { lessonScriptSchema, type LessonScript, type Step } from "./script";
import type { TimelineEvent } from "./timeline";

const lesson = (steps: Step[], id = "t"): LessonScript =>
  lessonScriptSchema.parse({
    id,
    title: "t",
    topic: "t",
    level: "beginner",
    language: "javascript",
    files: [{ path: "main.js", content: "" }],
    steps,
  });

const say = (text = "one two three four five"): Step => ({ kind: "say", text });
const type = (text: string): Step => ({ kind: "type", file: "main.js", text });
const inserts = (events: TimelineEvent[]) => events.filter((e) => e.type === "insert");

describe("narration", () => {
  test("estimates 150 words per minute", () => {
    expect(estimateSpeechMs("one two three four five")).toBe(2000);
    expect(estimateSpeechMs("  spaced \n  out  ")).toBe(800);
  });

  test("uses a given duration, and the estimate otherwise", () => {
    const timeline = compile(lesson([say(), say()]), { [clipId(1)]: 3456.4 });
    expect(timeline.audio.map((c) => [c.id, c.startMs, c.durationMs])).toEqual([
      ["say-0", 0, 2000],
      ["say-1", 2000 + TIMING.breathMs, 3456],
    ]);
  });

  test.each([
    ["an unknown clip", { "say-9": 100 }],
    ["zero", { "say-0": 0 }],
    ["NaN", { "say-0": NaN }],
  ])("rejects %s", (_name, durations) => {
    expect(() => compile(lesson([say()]), durations)).toThrow();
  });
});

describe("duration", () => {
  test("is the sum of clips and gaps for narration only", () => {
    expect(compile(lesson([say(), say(), say()])).durationMs).toBe(6000 + 2 * TIMING.breathMs);
  });

  test("includes the pause after a run", () => {
    expect(compile(lesson([say(), { kind: "run" }])).durationMs).toBe(
      2000 + TIMING.gapMs + TIMING.runHoldMs,
    );
  });

  test("ends at a final challenge", () => {
    const timeline = compile(
      lesson([
        say(),
        {
          kind: "challenge",
          prompt: "p",
          solution: [{ path: "main.js", content: "x" }],
          tests: [{ description: "d", assert: "true" }],
        },
      ]),
    );
    expect(timeline.events.at(-1)!.type).toBe("challenge-start");
    expect(timeline.durationMs).toBe(timeline.events.at(-1)!.atMs);
  });

  test("covers every clip and event, in order", () => {
    const { durationMs, audio, events } = compile(busyScript);
    const times = events.map((e) => e.atMs);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(Math.max(...times)).toBeLessThanOrEqual(durationMs);
    audio.forEach((clip, i) => {
      expect(clip.startMs + clip.durationMs).toBeLessThanOrEqual(durationMs);
      if (i > 0) {
        expect(clip.startMs).toBeGreaterThan(audio[i - 1].startMs + audio[i - 1].durationMs);
      }
    });
  });
});

describe("typing", () => {
  const text = "x".repeat(600);

  test("is one event per character at about 12 per second, with jitter", () => {
    const events = inserts(compile(lesson([type(text)])).events);
    expect(events).toHaveLength(600);
    const delays = events.slice(1).map((e, i) => e.atMs - events[i].atMs);
    const mean = delays.reduce((a, b) => a + b) / delays.length;
    expect(mean).toBeGreaterThan(78);
    expect(mean).toBeLessThan(89);
    expect(new Set(delays).size).toBeGreaterThan(10);
  });

  test("keeps surrogate pairs together", () => {
    const events = inserts(compile(lesson([type("a🎉b")])).events);
    expect(events.map((e) => [e.text, e.offset])).toEqual([
      ["a", 0],
      ["🎉", 1],
      ["b", 3],
    ]);
  });

  test("starts with the voice and is paced to end with the sentence", () => {
    const timeline = compile(lesson([say(), type("x".repeat(40)), say()]), { "say-0": 5000 });
    const events = inserts(timeline.events);
    // It begins just after the voice does, not at the end of the sentence.
    expect(events[0].atMs).toBe(TIMING.leadMs);
    // Forty characters would take about 3.3 seconds, so they are paced to fill the sentence.
    expect(events.at(-1)!.atMs).toBeGreaterThan(3500);
    expect(events.at(-1)!.atMs).toBeLessThanOrEqual(5000 - TIMING.settleMs);
    expect(timeline.audio[1].startMs).toBe(5000 + TIMING.breathMs);
  });

  test("spreads the lines of a short snippet over a long sentence without slowing the keystrokes", () => {
    const events = inserts(compile(lesson([say(), type("let a = 1;\nlet b = 2;\nlet c = 3;\n"), say()]), { "say-0": 21_000 }).events);
    expect(events[0].atMs).toBe(TIMING.leadMs);
    // The last line arrives late in the sentence, not within the first few seconds.
    expect(events.at(-1)!.atMs).toBeGreaterThan(12_000);
    expect(events.at(-1)!.atMs).toBeLessThanOrEqual(21_000 - TIMING.settleMs);
    // Within a line, keys come at a normal pace.
    const withinLine = events.slice(1, 10).map((e, i) => e.atMs - events[i].atMs);
    expect(Math.max(...withinLine)).toBeLessThan((1000 / TIMING.charsPerSecond) * 2.2);
  });

  test("never types absurdly slowly or fast to fit", () => {
    const slow = inserts(compile(lesson([say(), type("ab"), say()]), { "say-0": 60_000 }).events);
    expect(slow.at(-1)!.atMs).toBeLessThan(10_000);
    const quick = inserts(compile(lesson([say(), type("x".repeat(100)), say()]), { "say-0": 3000 }).events);
    const natural = (100 * 1000) / TIMING.charsPerSecond;
    expect(quick.at(-1)!.atMs - quick[0].atMs).toBeGreaterThanOrEqual(natural * TIMING.minTypingStretch * 0.7);
  });

  test("makes the next narration wait when it takes longer than the clip", () => {
    const timeline = compile(lesson([say(), type("x".repeat(100)), say()]));
    const events = inserts(timeline.events);
    expect(events[0].atMs).toBe(TIMING.leadMs);
    expect(timeline.audio[1].startMs).toBeGreaterThan(events.at(-1)!.atMs);
  });

  test("runs only after typing and narration are done", () => {
    const { events, audio } = compile(lesson([say(), type("abc"), { kind: "run" }]));
    const run = events.find((e) => e.type === "run")!;
    expect(run.atMs).toBe(audio[0].durationMs + TIMING.gapMs);
  });
});

describe("determinism", () => {
  test("gives identical output for identical input", () => {
    expect(compile(busyScript)).toEqual(compile(structuredClone(busyScript)));
  });

  test("seeds the jitter from the lesson id", () => {
    const times = (id: string) => compile(lesson([type("abcdefgh")], id)).events.map((e) => e.atMs);
    expect(times("a")).not.toEqual(times("b"));
  });

  test("does not change the script", () => {
    const copy = structuredClone(busyScript);
    compile(copy);
    expect(copy).toEqual(busyScript);
  });
});

describe("typing rhythm", () => {
  test("pauses at the end of a line, and types indentation quickly", () => {
    const code = "if (a) {\n    go();\n}\n";
    const typed = inserts(compile(lesson([type(code)])).events);
    const gap = (i: number) => typed[i + 1].atMs - typed[i].atMs;
    const newline = code.indexOf("\n");
    // The first indent space comes right after the newline.
    const indent = newline + 1;
    expect(gap(newline)).toBeGreaterThanOrEqual(TIMING.lineEndPauseMs);
    expect(gap(indent)).toBeLessThan(1000 / TIMING.charsPerSecond);
  });
});
