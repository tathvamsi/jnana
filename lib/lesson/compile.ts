/**
 * Turns a LessonScript into a Timeline.
 *
 * Each beat starts when the one before it, and its pause, has finished. Inside a beat every action
 * fires when the voice reaches the words in its `at`. Actions in one beat do not overlap: if typing
 * runs past its sentence, the beat grows, so the next beat starts later instead of falling out of step.
 */
import { applyEdit, resolveEdit, type Files } from "./edits";
import { actionsInSpokenOrder, type Action, type LessonScript, type Target } from "./script";
import type { AudioClip, PointerTarget, Timeline, TimelineEvent } from "./timeline";
import { estimateWordTimes, findAnchor, wordTimesOf, wordsOf } from "./words";

export const TIMING = {
  /** The pace of narration when nothing was recorded. */
  wordsPerMinute: 140,
  /** Typing speed is drawn from this range for every key, with the seeded jitter. */
  minCharsPerSecond: 8,
  maxCharsPerSecond: 14,
  /** Extra time after a character, as a typist stops at punctuation and at the end of a line. */
  pauseAfter: { ",": 120, ";": 160, ".": 200, ":": 160, "\n": 280, "{": 120, "}": 120 } as Record<string, number>,
  /** Indentation is typed at this fraction of the usual time per character. */
  indentFactor: 0.3,
  /** Pause between two actions of a beat. */
  gapMs: 250,
  /** Keep scene changes close to the narration, even for older generated scripts. */
  maxBeatTransitionPauseMs: 250,
  /** The pointer takes this long to glide to its target. */
  glideMs: 400,
  /** How long a highlight stays when it has no length of its own. */
  highlightMs: 2400,
  /** Time to look at the output after a run. */
  runHoldMs: 1500,
  /** The preview panel's opening or closing animation. */
  panelMs: 450,
} as const;

/** Id of the audio clip for the beat at this index. */
export const clipId = (beatIndex: number) => `beat-${beatIndex}`;

export function estimateSpeechMs(text: string): number {
  return Math.round((wordsOf(text).length * 60_000) / TIMING.wordsPerMinute);
}

/**
 * A narration clip lasts as long as its entry in `audioDurations` (clip id to
 * milliseconds), or else its recorded audio, or else an estimate. The same input always gives the same output.
 */
export function compile(
  script: LessonScript,
  audioDurations: Readonly<Record<string, number>> = {},
): Timeline {
  checkDurations(script, audioDurations);

  const random = seededRandom(script.id);
  const audio: AudioClip[] = [];
  const events: TimelineEvent[] = [];
  let files: Files = new Map(script.files.map((f) => [f.path, f.content]));
  let activeFile = script.files[0].path;
  let lastPointer = "";
  let now = 0;

  const usesPreviewCues = script.beats.some((b) => b.actions.some((a) => a.do === "showPreview" || a.do === "hidePreview"));

  const resolve = (target: Target, file: string): PointerTarget => {
    if ("ui" in target) return { ui: target.ui };
    const name = target.file ?? file;
    const content = files.get(name) ?? "";
    if ("line" in target) {
      const lines = content.split("\n");
      const from = lines.slice(0, target.line - 1).reduce((n, l) => n + l.length + 1, 0);
      const last = Math.min(lines.length, target.endLine ?? target.line);
      const to = lines.slice(0, last).reduce((n, l) => n + l.length + 1, 0) - 1;
      return { file: name, from, to: Math.max(from, to) };
    }
    let from = -1;
    for (let n = 0; n < (target.occurrence ?? 1); n++) from = content.indexOf(target.find, from + 1);
    return { file: name, from, to: from + target.find.length };
  };

  for (const [index, beat] of script.beats.entries()) {
    const id = clipId(index);
    const durationMs = Math.round(audioDurations[id] ?? beat.audio?.durationMs ?? estimateSpeechMs(beat.say));
    const start = now;
    const times = wordTimesOf(beat.say, durationMs, beat.audio?.words);
    const spoken = wordsOf(beat.say);
    const measured = beat.audio?.words?.length === spoken.length;
    audio.push({
      id,
      src: beat.audio?.src ?? "",
      startMs: start,
      durationMs,
      text: beat.say,
      words: spoken.map((text, i) => ({ text, ...times[i] })),
      aligned: measured,
    });
    const speechEnd = start + durationMs;
    // The earliest moment the next action may begin.
    let free = start;
    let busyUntil = start;

    const point = (target: PointerTarget, at: number, click: boolean) => {
      const key = JSON.stringify(target) + (click ? "!" : "");
      if (key === lastPointer && !click) return;
      lastPointer = key;
      events.push({ atMs: Math.max(0, at - TIMING.glideMs), type: "pointer", target, glideMs: TIMING.glideMs, click });
    };

    for (const { action, word } of actionsInSpokenOrder(beat)) {
      const anchor = start + (times[word]?.startMs ?? 0);
      const begin = Math.max(anchor, free);
      const end = perform(action, begin);
      busyUntil = Math.max(busyUntil, end);
      free = end + TIMING.gapMs;
    }

    // Older scripts may contain 700–1200ms pauses after every beat. Those
    // pauses accumulate into conspicuous blank gaps between video frames.
    now = Math.max(speechEnd, busyUntil) + Math.min(beat.pauseAfterMs, TIMING.maxBeatTransitionPauseMs);

    /** Emits the events of one action starting at `begin`. Returns when it is over. */
    function perform(action: Action, begin: number): number {
      const file = "file" in action && action.file ? action.file : activeFile;
      switch (action.do) {
        case "point": {
          const target = resolve(action.target, activeFile);
          point(target, begin, action.click ?? false);
          return begin;
        }
        case "highlight": {
          const target = resolve(action.target, activeFile);
          const ms = action.ms ?? TIMING.highlightMs;
          point(target, begin, false);
          if ("file" in target) {
            if (target.file !== activeFile) {
              events.push({ atMs: begin, type: "open", file: target.file });
              activeFile = target.file;
            }
            events.push({ atMs: begin, type: "highlight", file: target.file, from: target.from, to: target.to, durationMs: ms });
          }
          return begin + Math.min(ms, 600);
        }
        case "type":
        case "replace":
        case "delete":
        case "clearFile": {
          const resolved = resolveEdit(
            files,
            action.do === "type"
              ? { kind: "type", file, text: action.text, at: action.line }
              : action.do === "clearFile"
                ? { kind: "replace", file, find: files.get(file) ?? "", with: "" }
                : { kind: "replace", file, find: action.find, with: action.do === "replace" ? action.with : "" },
          );
          if (!resolved.ok) throw new Error(`lesson ${script.id}: ${resolved.error}`);
          const edit = resolved.edit;
          files = applyEdit(files, edit);
          let t = begin;
          if (file !== activeFile) {
            events.push({ atMs: t, type: "open", file });
            activeFile = file;
            t += TIMING.gapMs;
          }
          point({ file, from: edit.from, to: edit.from }, t, false);
          if (edit.to > edit.from) {
            // What is about to go is shown selected first.
            events.push({ atMs: t, type: "highlight", file, from: edit.from, to: edit.to, durationMs: 500 });
            t += 500;
            events.push({ atMs: t, type: "delete", file, from: edit.from, to: edit.to });
            t += TIMING.gapMs;
          }
          let offset = edit.from;
          let lineStart = true;
          // Iterates by code point, so surrogate pairs are never split.
          for (const char of edit.insert) {
            events.push({ atMs: t, type: "insert", file, offset, text: char });
            offset += char.length;
            const cps = TIMING.minCharsPerSecond + (TIMING.maxCharsPerSecond - TIMING.minCharsPerSecond) * random();
            const indenting = char === " " && lineStart;
            lineStart = char === "\n" || (lineStart && char === " ");
            t += Math.round((1000 / cps) * (indenting ? TIMING.indentFactor : 1)) + (TIMING.pauseAfter[char] ?? 0);
          }
          return t;
        }
        case "openFile": {
          point({ ui: "tabs" }, begin, true);
          events.push({ atMs: begin, type: "open", file: action.file });
          activeFile = action.file;
          return begin + TIMING.gapMs;
        }
        case "scroll": {
          const content = files.get(file) ?? "";
          const offset = content.split("\n").slice(0, action.line - 1).reduce((n, l) => n + l.length + 1, 0);
          events.push({ atMs: begin, type: "scroll", file, offset });
          return begin + TIMING.gapMs;
        }
        case "run": {
          point({ ui: "run" }, begin, true);
          events.push({ atMs: begin, type: "run" });
          return begin + TIMING.runHoldMs;
        }
        case "showPreview":
        case "hidePreview":
          events.push({ atMs: begin, type: "preview", open: action.do === "showPreview" });
          return begin + TIMING.panelMs;
        case "challenge": {
          // The learner is not stopped in the middle of a sentence.
          const atMs = Math.max(begin, speechEnd);
          const { prompt, hint, solution, tests } = action;
          events.push({
            atMs,
            type: "challenge-start",
            challenge: { prompt, ...(hint === undefined ? {} : { hint }), solution, tests },
          });
          return atMs;
        }
      }
    }
  }

  // Stable, so that events with the same time keep the order they were made in.
  events.sort((a, b) => a.atMs - b.atMs);
  const last = events.at(-1)?.atMs ?? 0;
  return {
    lessonId: script.id,
    language: script.language,
    durationMs: Math.max(now, last),
    files: script.files.map((f) => ({ ...f })),
    previewOpenAtStart: !usesPreviewCues,
    audio,
    events,
  };
}

function checkDurations(script: LessonScript, durations: Readonly<Record<string, number>>) {
  const ids = new Set(script.beats.map((_, i) => clipId(i)));
  for (const [id, ms] of Object.entries(durations)) {
    if (!ids.has(id)) throw new Error(`lesson ${script.id}: no beat for clip "${id}"`);
    if (!Number.isFinite(ms) || ms <= 0) {
      throw new Error(`lesson ${script.id}: bad duration ${ms} for clip "${id}"`);
    }
  }
}

/** The time at which the voice starts the words `at` in a beat, from the start of its recording. Used by checks. */
export function anchorMs(say: string, at: string, durationMs: number, recorded?: Parameters<typeof wordTimesOf>[2]): number | null {
  const word = findAnchor(say, at);
  return word === -1 ? null : (wordTimesOf(say, durationMs, recorded)[word] ?? estimateWordTimes(say, durationMs)[word]).startMs;
}

/** mulberry32, seeded with an FNV-1a hash of the string. Returns [0, 1). */
function seededRandom(seed: string): () => number {
  let state = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    state = Math.imul(state ^ seed.charCodeAt(i), 0x01000193);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
