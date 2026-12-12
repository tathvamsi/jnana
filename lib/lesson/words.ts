/** Words of a narration: finding the one an action is anchored to, and when each is spoken. */

/** A word compared without case or punctuation, so "Variables," matches "variables". */
export const normalizeWord = (word: string) => word.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The words of a narration, as the voice reads them. Alignment, captions and anchors all use this split. */
export const wordsOf = (say: string) => say.trim().split(/\s+/).filter(Boolean);

/** Index of the first word of `phrase` inside `say`, or -1. Case and punctuation are ignored. */
export function findAnchor(say: string, phrase: string): number {
  const hay = wordsOf(say).map(normalizeWord);
  const needle = wordsOf(phrase).map(normalizeWord).filter(Boolean);
  if (needle.length === 0) return -1;
  for (let i = 0; i + needle.length <= hay.length; i++) {
    if (needle.every((n, k) => hay[i + k] === n)) return i;
  }
  return -1;
}

export interface WordTime {
  /** Milliseconds from the start of the beat's recording. */
  startMs: number;
  endMs: number;
}

/** A longer word takes longer, and a comma or full stop adds a pause. */
export function wordWeight(word: string): number {
  const pause = /[.!?]["')]*$/.test(word) ? 6 : /[,;:—-]["')]*$/.test(word) ? 3 : 0;
  return word.length + 1 + pause;
}

/** Times for every word when no alignment was made: the clip's length shared out by word weight. */
export function estimateWordTimes(say: string, durationMs: number): WordTime[] {
  const words = wordsOf(say);
  const total = words.reduce((sum, w) => sum + wordWeight(w), 0) || 1;
  let before = 0;
  return words.map((w) => {
    const startMs = Math.round((before / total) * durationMs);
    before += wordWeight(w);
    return { startMs, endMs: Math.round((before / total) * durationMs) };
  });
}

/** The recorded times of the words if there are any for exactly these words, else an estimate. */
export function wordTimesOf(say: string, durationMs: number, recorded?: ReadonlyArray<WordTime & { w?: string }>): WordTime[] {
  const words = wordsOf(say);
  if (recorded && recorded.length === words.length) return recorded.map(({ startMs, endMs }) => ({ startMs, endMs }));
  return estimateWordTimes(say, durationMs);
}
