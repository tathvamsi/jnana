import { describe, expect, it } from "vitest";
import type { CaptionWord } from "@/lib/lesson/timeline";
import { estimateWordTimes, wordsOf } from "@/lib/lesson/words";
import { captionAt, captionSentences, MAX_CHARS, MIN_WORDS } from "./caption";

const timed = (say: string, durationMs: number): CaptionWord[] =>
  estimateWordTimes(say, durationMs).map((t, i) => ({ text: wordsOf(say)[i], ...t }));
const text = (g: CaptionWord[]) => g.map((w) => w.text).join(" ");

const say =
  "A program is a set of instructions. It runs. JavaScript is a language for writing those instructions, and it can run in a browser or in other places too, such as a server. Ready? Let's begin.";

describe("captionSentences", () => {
  const groups = captionSentences(timed(say, 20_000));
  it("keeps every word, in order", () => expect(groups.map(text).join(" ")).toBe(say));
  it("never shows a fragment of fewer than four words", () => {
    for (const g of groups) expect(g.length).toBeGreaterThanOrEqual(MIN_WORDS);
  });
  it("joins short sentences to a neighbour", () => {
    expect(text(groups[0])).toBe("A program is a set of instructions. It runs.");
    expect(text(groups.at(-1)!)).toContain("Ready? Let's begin.");
  });
  it("splits a sentence that is too long for two lines, at a comma", () => {
    const long = "First we look at the code, which is short and simple to read, and then we change one part of it to see what happens in the output below.";
    const parts = captionSentences(timed(long, 9000));
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) {
      expect(text(p).length).toBeLessThanOrEqual(MAX_CHARS);
      expect(p.length).toBeGreaterThanOrEqual(MIN_WORDS);
    }
    expect(text(parts[0])).toMatch(/,$/);
  });
  it("copes with empty and tiny narration", () => {
    expect(captionSentences([])).toEqual([]);
    expect(captionSentences(timed("Hi", 500)).map(text)).toEqual(["Hi"]);
  });
});

describe("captionAt", () => {
  const words = timed(say, 20_000);
  const clip = { words, aligned: true, durationMs: 20_000 };
  it("lights the word being spoken", () => {
    const c = captionAt(clip, words[2].startMs + 1)!;
    expect(c.words.map((w) => w.state)).toEqual(c.words.map((_, i) => (i < 2 ? "done" : i === 2 ? "now" : "next")));
  });
  it("replaces the sentence as the voice moves on", () => {
    const second = captionSentences(words)[1];
    const c = captionAt(clip, second[0].startMs + 1)!;
    expect(c.sentence).toBe(1);
    expect(c.words.map((w) => w.text).join(" ")).toBe(text(second));
  });
  it("shows the sentence whole, without a lit word, when timings were only estimated", () => {
    const c = captionAt({ ...clip, aligned: false }, 100)!;
    expect(c.karaoke).toBe(false);
    expect(c.words.every((w) => w.state === "plain")).toBe(true);
  });
  it("shows the first sentence early, and nothing long after the clip", () => {
    expect(captionAt(clip, -50)!.sentence).toBe(0);
    expect(captionAt(clip, 20_000 + 801)).toBeNull();
  });
});

describe("missing word timings", () => {
  const text = "First we look at the code. Then we run it and read the output.";
  it("captionSentences never throws on missing or empty words", () => {
    expect(captionSentences(undefined)).toEqual([]);
    expect(captionSentences(null)).toEqual([]);
    expect(captionSentences([])).toEqual([]);
  });
  it("falls back to sentence-level captions from the clip's text when words are missing", () => {
    for (const words of [undefined, null, []]) {
      const c = captionAt({ words, text, aligned: false, durationMs: 8000 }, 100)!;
      expect(c.karaoke).toBe(false);
      expect(c.words.map((w) => w.text).join(" ")).toBe("First we look at the code.");
      expect(c.words.every((w) => w.state === "plain")).toBe(true);
    }
  });
  it("moves through the sentences using the text alone", () => {
    const early = captionAt({ text: "One two three four. Five six seven eight.", durationMs: 8000 }, 100)!;
    const late = captionAt({ text: "One two three four. Five six seven eight.", durationMs: 8000 }, 7900)!;
    expect(early.words.map((w) => w.text).join(" ")).toBe("One two three four.");
    expect(late.words.map((w) => w.text).join(" ")).toBe("Five six seven eight.");
  });
  it("returns null, not an error, with neither words nor text", () => {
    expect(captionAt({ durationMs: 1000 }, 0)).toBeNull();
    expect(captionAt({ words: [], text: "", durationMs: 1000 }, 0)).toBeNull();
  });
  it("still lights words when measured timings are given", () => {
    const words = timed(text, 8000);
    const c = captionAt({ words, aligned: true, text, durationMs: 8000 }, words[1].startMs + 1)!;
    expect(c.karaoke).toBe(true);
    expect(c.words.filter((w) => w.state === "now")).toHaveLength(1);
  });
});
