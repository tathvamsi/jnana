/**
 * Captions show one whole sentence at a time, like subtitles. A sentence is never cut into
 * a fragment: groups of fewer than MIN_WORDS words join their neighbour, and only a sentence
 * too long for two lines is split, at a comma where it can. When the words were measured from
 * the recording the word being spoken is lit (karaoke); otherwise the whole sentence is shown.
 */
import type { CaptionWord } from "@/lib/lesson/timeline";
import { estimateWordTimes, wordsOf } from "@/lib/lesson/words";

/** Shortest caption, in words. */
export const MIN_WORDS = 4;
/** Longest caption, in characters. About two lines of the caption box. */
export const MAX_CHARS = 130;

const ends = (word: string) => /[.!?]["')]*$/.test(word);
const softEnds = (word: string) => /[,;:—-]["')]*$/.test(word);
const size = (words: CaptionWord[]) => words.reduce((n, w) => n + w.text.length + 1, -1);

/** Splits a long group in two, near the middle, at a comma if one leaves both halves long enough. */
function split(group: CaptionWord[]): CaptionWord[][] {
  if (size(group) <= MAX_CHARS || group.length < MIN_WORDS * 2) return [group];
  const middle = group.length / 2;
  let best = -1;
  for (let i = MIN_WORDS; i <= group.length - MIN_WORDS; i++) {
    if (softEnds(group[i - 1].text) && (best === -1 || Math.abs(i - middle) < Math.abs(best - middle))) best = i;
  }
  if (best === -1) best = Math.round(middle);
  return [...split(group.slice(0, best)), ...split(group.slice(best))];
}

/** The sentences of a narration, as groups of words with their times. */
export function captionSentences(words: readonly CaptionWord[] | null | undefined): CaptionWord[][] {
  if (!Array.isArray(words) || words.length === 0) return [];
  const groups: CaptionWord[][] = [];
  let current: CaptionWord[] = [];
  for (const word of words) {
    current.push(word);
    if (ends(word.text)) {
      groups.push(current);
      current = [];
    }
  }
  if (current.length) groups.push(current);

  // A short sentence joins the one before it, or the one after if it comes first.
  const merged: CaptionWord[][] = [];
  for (const group of groups) {
    const last = merged.at(-1);
    if (last && group.length < MIN_WORDS && size([...last, ...group]) <= MAX_CHARS * 1.3) last.push(...group);
    else merged.push([...group]);
  }
  while (merged.length > 1 && merged[0].length < MIN_WORDS) merged.splice(0, 2, [...merged[0], ...merged[1]]);
  return merged.flatMap(split);
}

export interface Caption {
  /** Changes when the next sentence replaces this one, and not as the words are lit. */
  sentence: number;
  words: { text: string; state: "done" | "now" | "next" | "plain" }[];
  /** Whether the current word is lit. False when the word times are only estimated. */
  karaoke: boolean;
}

/** What a caption needs of a narration clip. Word times may be missing; the text then stands in. */
export interface CaptionClip {
  words?: readonly CaptionWord[] | null;
  text?: string;
  aligned?: boolean;
  durationMs: number;
}

/** Word times for a clip: its own if it has any, else spread over the clip's text. Never throws. */
export function wordsOfClip(clip: CaptionClip): { words: CaptionWord[]; measured: boolean } {
  if (Array.isArray(clip.words) && clip.words.length > 0) return { words: [...clip.words], measured: clip.aligned === true };
  const spoken = typeof clip.text === "string" ? wordsOf(clip.text) : [];
  const times = estimateWordTimes(spoken.join(" "), Math.max(1, clip.durationMs || 0));
  return { words: spoken.map((text, i) => ({ text, ...times[i] })), measured: false };
}

/** The caption to show `elapsedMs` into a clip, or null once the clip has been over for a moment. */
export function captionAt(clip: CaptionClip, elapsedMs: number, lingerMs = 800): Caption | null {
  if (elapsedMs > clip.durationMs + lingerMs) return null;
  const { words, measured } = wordsOfClip(clip);
  const sentences = captionSentences(words);
  if (sentences.length === 0) return null;
  const index = Math.max(0, sentences.findLastIndex((s) => s[0].startMs <= elapsedMs));
  const sentence = sentences[index];
  const now = sentence.findLastIndex((w) => w.startMs <= elapsedMs);
  return {
    sentence: index,
    karaoke: measured,
    words: sentence.map((w, i) => ({
      text: w.text,
      state: !measured ? "plain" : i < now ? "done" : i === now ? "now" : "next",
    })),
  };
}
