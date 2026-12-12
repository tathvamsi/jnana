/**
 * The quality gate: rules a directed lesson must pass before it is voiced. Each finding says what
 * is wrong and where, in words the director can act on when the lesson is sent back.
 */
import { compile, clipId } from "../lesson/compile";
import type { Action, LessonScript } from "../lesson/script";
import type { Timeline } from "../lesson/timeline";
import { stateAt } from "../lesson/state";
import { findAnchor, normalizeWord, wordsOf } from "../lesson/words";

export const LIMITS = {
  /** Most speech with nothing changing on screen. */
  silentScreenMs: 10_000,
  /** Most typing with nobody talking. */
  silentTypingMs: 2_000,
  /** Most lines in one burst of typing. */
  burstLines: 2,
  /** Typing with a gap shorter than this is one burst. */
  burstGapMs: 1_200,
  /** The lesson opens with why it matters: no code is typed before this. */
  noCodeMs: 15_000,
  /** The narrator says "pause here" and the lesson stops within this long. */
  pauseSlackMs: 4_000,
} as const;

export interface Finding {
  rule:
    | "screen-still"
    | "typing-silent"
    | "burst-long"
    | "unpointed"
    | "instruction-unmatched"
    | "code-too-early"
    | "predict-order"
    | "challenge-staging"
    | "challenge-count"
    | "pause-mismatch"
    | "unknown-concept"
    | "solution-unshown";
  message: string;
  atMs?: number;
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

function overlap(a0: number, a1: number, b0: number, b1: number) {
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
}

const VISUAL = new Set(["insert", "delete", "open", "run", "pointer", "highlight", "preview", "scroll", "challenge-start"]);

export function checkQuality(lesson: LessonScript, timeline: Timeline = compile(lesson)): Finding[] {
  const findings: Finding[] = [];
  const speech = timeline.audio.map((c) => [c.startMs, c.startMs + c.durationMs] as const);
  const speechIn = (from: number, to: number) => speech.reduce((n, [s, e]) => n + overlap(from, to, s, e), 0);

  // 1. Too long talking over a screen that does not change.
  const marks = [0, ...timeline.events.filter((e) => VISUAL.has(e.type)).map((e) => e.atMs), timeline.durationMs];
  for (let i = 1; i < marks.length; i++) {
    const talked = speechIn(marks[i - 1], marks[i]);
    if (talked > LIMITS.silentScreenMs) {
      const beat = timeline.audio.findIndex((c) => c.startMs + c.durationMs > marks[i - 1] + 1000);
      findings.push({
        rule: "screen-still",
        atMs: marks[i - 1],
        message: `${seconds(talked)} of speech from ${seconds(marks[i - 1])} with nothing changing on screen (around beat ${beat + 1}). Add a point or highlight.`,
      });
    }
  }

  // 2. Typing with nobody talking.
  const typing = timeline.events.filter((e) => e.type === "insert");
  let burst: number[] = [];
  const closeBurst = () => {
    if (burst.length > 1) {
      const from = burst[0];
      const to = burst[burst.length - 1];
      const quiet = to - from - speechIn(from, to);
      if (quiet > LIMITS.silentTypingMs) {
        findings.push({ rule: "typing-silent", atMs: from, message: `${seconds(quiet)} of typing at ${seconds(from)} with no speech. Anchor it earlier in a longer sentence, or shorten it.` });
      }
    }
    burst = [];
  };
  for (const e of typing) {
    if (burst.length && e.atMs - burst[burst.length - 1] > LIMITS.burstGapMs) closeBurst();
    burst.push(e.atMs);
  }
  closeBurst();

  // 3. Bursts that are too long.
  lesson.beats.forEach((beat, b) =>
    beat.actions.forEach((a) => {
      if (a.do !== "type") return;
      const lines = a.text.replace(/\n$/, "").split("\n").length;
      if (lines > LIMITS.burstLines) {
        findings.push({ rule: "burst-long", message: `Beat ${b + 1}: a type action has ${lines} lines (most ${LIMITS.burstLines}). Split it across beats.` });
      }
    }),
  );

  // 4. Every piece of code the voice names is pointed at in the same beat.
  const elements = codeElements(lesson);
  lesson.beats.forEach((beat, b) => {
    const spoken = wordsOf(beat.say).map(normalizeWord);
    const text = beat.say.toLowerCase();
    const pointedHere = beat.actions.flatMap((a) =>
      a.do === "point" || a.do === "highlight" ? [a.target] : [],
    );
    for (const el of elements) {
      const said = el.said ? el.said.test(text) : spoken.includes(el.key);
      if (!said) continue;
      // Typing it as it is named shows it too.
      const typedHere = beat.actions.some((a) => (a.do === "type" ? el.matches(a.text.toLowerCase()) : a.do === "replace" ? el.matches(a.with.toLowerCase()) : false));
      const covered =
        typedHere ||
        pointedHere.some((t) => ("find" in t ? el.matches(t.find.toLowerCase()) : "line" in t ? true : t.ui === el.key));
      if (!covered) {
        findings.push({ rule: "unpointed", message: `Beat ${b + 1} says "${el.label}" but has no point or highlight on it in that beat. Point at it when it is named.` });
      }
    }
  });

  // 6. Nothing is typed in the opening: it says why the lesson matters first.
  const firstTyped = timeline.events.find((e) => e.type === "insert");
  if (firstTyped && firstTyped.atMs < LIMITS.noCodeMs) {
    findings.push({
      rule: "code-too-early",
      atMs: firstTyped.atMs,
      message: `Code starts at ${seconds(firstTyped.atMs)}. Open with at least ${seconds(LIMITS.noCodeMs)} on why this matters, before any code.`,
    });
  }

  // 7. A prediction is asked for before the code runs.
  const runBeats = lesson.beats.flatMap((beat, b) => (beat.actions.some((a) => a.do === "run") ? [b] : []));
  lesson.beats.forEach((beat, b) => {
    const m = PREDICT.exec(beat.say);
    if (!m) return;
    const word = wordsOf(beat.say.slice(0, m.index)).length;
    const early = beat.actions.some((a) => a.do === "run" && findAnchor(beat.say, a.at) !== -1 && findAnchor(beat.say, a.at) < word);
    if (early) {
      findings.push({ rule: "predict-order", message: `Beat ${b + 1} runs the code before it asks for a prediction. Ask first, then run.` });
    } else if (!runBeats.some((r) => r >= b)) {
      findings.push({ rule: "predict-order", message: `Beat ${b + 1} asks for a prediction but the code never runs afterwards. Add a run after it.` });
    }
  });

  // 8. The challenge is staged: announced, code stripped, the task typed as comments, and only then the pause.
  lesson.beats.forEach((beat, b) => {
    const challenge = beat.actions.find((a) => a.do === "challenge");
    if (!challenge || challenge.do !== "challenge") return;
    const at = (a: Action) => findAnchor(beat.say, a.at);
    const challengeAt = at(challenge);
    const strip = beat.actions.find((a) => (a.do === "clearFile" || a.do === "replace" || a.do === "delete") && at(a) <= challengeAt);
    const task = beat.actions.find(
      (a) => a.do === "type" && at(a) <= challengeAt && a.text.trim().split("\n").every((l) => /^\s*(\/\/|\/\*|\*|#|<!--)/.test(l)),
    );
    if (!/\b(your turn|challenge|try (it|this)|now you|over to you)\b/i.test(beat.say)) {
      findings.push({ rule: "challenge-staging", message: `Beat ${b + 1} does not announce the challenge ("your turn", "now you"). Say it before the pause.` });
    }
    if (!strip) {
      findings.push({ rule: "challenge-staging", message: `Beat ${b + 1}: clear or strip the code the learner will rebuild (clearFile or replace) before the challenge.` });
    }
    if (!task) {
      findings.push({ rule: "challenge-staging", message: `Beat ${b + 1}: type the task into the editor as comments (lines starting with //) before the challenge.` });
    }

    // Counting words in the task: "a second console.log" is right only if exactly one is there.
    const atChallenge = timeline.events.find((e) => e.type === "challenge-start");
    const code = atChallenge ? [...stateAt(timeline, lesson.files, atChallenge.atMs - 1).files.values()].join("\n") : "";
    const stripped = code.split("\n").filter((l) => !/^\s*(\/\/|\/\*|\*)/.test(l)).join("\n").toLowerCase();
    const wording = `${beat.say} ${challenge.prompt}`;
    for (const m of wording.matchAll(/\b(second|third)\s+([\w.]+)/gi)) {
      const want = m[1].toLowerCase() === "second" ? 1 : 2;
      const have = stripped.split(m[2].toLowerCase().replace(/[.,;:!?]+$/, "")).length - 1;
      if (have !== want) {
        findings.push({ rule: "challenge-count", message: `Beat ${b + 1} says "${m[0]}", but the code at the challenge has ${have} of "${m[2]}" (needs ${want}). Reword it from the code, for example "add a ${m[2]}".` });
      }
    }

    // "Pause here" is the moment playback stops.
    const clip = timeline.audio[b];
    const pause = /\bpause\b/i.exec(beat.say);
    const event = timeline.events.find((e) => e.type === "challenge-start" && e.atMs >= clip.startMs);
    if (pause && event && clip.words.length) {
      const word = Math.min(clip.words.length - 1, wordsOf(beat.say.slice(0, pause.index)).length);
      const wait = event.atMs - (clip.startMs + clip.words[word].startMs);
      if (wait > LIMITS.pauseSlackMs) {
        findings.push({ rule: "pause-mismatch", message: `Beat ${b + 1} says "pause" ${seconds(wait)} before playback stops. End the beat on "pause here".` });
      }
    }
  });

  // 9. The narration keeps to ideas the lesson has.
  const known = knownWords(lesson);
  const reported = new Set<string>();
  lesson.beats.forEach((beat, b) => {
    for (const word of wordsOf(beat.say).map(normalizeWord)) {
      const term = TERMS.find((t) => word === t || word === `${t}s` || word === `${t}es`);
      if (term && !known.has(term) && !reported.has(term)) {
        reported.add(term);
        findings.push({ rule: "unknown-concept", message: `Beat ${b + 1} talks about "${term}", which is not in this lesson's code or concepts. Remove it, or add it to "concepts" if the lesson teaches it.` });
      }
    }
  });

  // 10. A solution that is talked about is also shown.
  const talked = lesson.beats.findIndex((beat) => SOLUTION.test(beat.say));
  if (talked !== -1 && !lesson.beats.slice(talked).some((beat) => beat.actions.some((a) => a.do === "type" || a.do === "replace"))) {
    findings.push({ rule: "solution-unshown", message: `Beat ${talked + 1} mentions the solution but it is never typed on screen. Type it in a beat after the challenge.` });
  }

  // 5. Narration that tells the learner to do something the screen never does.
  lesson.beats.forEach((beat, b) => {
    for (const verb of spokenInstructions(beat.say)) {
      if (!beat.actions.some((a) => ACTIONS_FOR[verb].includes(a.do))) {
        findings.push({
          rule: "instruction-unmatched",
          message: `Beat ${b + 1} says "${verb}" as an instruction but has no matching action (${ACTIONS_FOR[verb].join(" or ")}). Add one, anchored to those words, or reword the narration.`,
        });
      }
    }
  });
  return findings.filter((f, i) => findings.findIndex((g) => g.message === f.message) === i);
}

type Instruction = "change" | "type" | "run" | "add" | "replace" | "delete" | "clear";

/** What the screen must do in the same beat for each spoken instruction. A challenge hands the task to the learner. */
const ACTIONS_FOR: Record<Instruction, Action["do"][]> = {
  change: ["replace", "type", "delete", "clearFile", "challenge"],
  type: ["type", "replace", "challenge"],
  add: ["type", "challenge"],
  run: ["run", "challenge"],
  replace: ["replace", "type", "challenge"],
  delete: ["delete", "replace", "clearFile", "challenge"],
  clear: ["clearFile", "delete", "replace", "challenge"],
};

const VERB_OF: Record<string, Instruction> = {
  change: "change", changed: "change", changes: "change",
  type: "type", typed: "type", types: "type",
  run: "run", ran: "run", runs: "run",
  add: "add", added: "add", adds: "add",
  replace: "replace", replaced: "replace", replaces: "replace",
  delete: "delete", deleted: "delete", remove: "delete", removed: "delete",
  clear: "clear", cleared: "clear",
};

/** A verb counts when it opens a sentence or clause, or follows "now", "let's", "we", "I" and the like: said or done by the teacher. */
const INSTRUCTION =
  /(?:^|[.!?,;:]\s+|\b(?:now|then|next|please|first|finally|let's|lets|let us|let me|we|you|and|i|i'll)\s+(?:can\s+|will\s+|should\s+|could\s+|just\s+|'ll\s+)?)(changed?|changes|types?|typed|run|ran|runs|add|added|adds|replace[sd]?|delete[sd]?|remove[sd]?|clear(?:ed)?)\b/gi;

export function spokenInstructions(say: string): Instruction[] {
  const found = new Set<Instruction>();
  for (const m of say.matchAll(INSTRUCTION)) {
    const verb = VERB_OF[m[1].toLowerCase()];
    if (verb) found.add(verb);
  }
  return [...found];
}

const PREDICT = /\b(predict|prediction|guess|what do you (think|expect)|what will)\b/i;
const SOLUTION = /\b(solution|here is (how|one way)|one way to solve|let me solve|let's solve)\b/i;

/** Technical terms a narration must not use unless the lesson has them. */
const TERMS = ["variable", "function", "array", "object", "loop", "parameter", "argument", "method", "class", "operator", "boolean", "number", "string", "condition", "expression", "statement", "syntax", "comment", "return", "keyword"];

/** Every word of the lesson's code, title, topic and concepts: what the narration may speak of. */
function knownWords(lesson: LessonScript): Set<string> {
  const text = [
    lesson.title,
    lesson.topic,
    ...(lesson.concepts ?? []),
    ...lesson.files.map((f) => f.content),
    ...lesson.beats.flatMap((b) => b.actions.flatMap((a) => (a.do === "type" ? [a.text] : a.do === "replace" ? [a.with] : []))),
  ].join(" ");
  const words = new Set<string>();
  for (const w of text.split(/[^A-Za-z0-9]+/).map(normalizeWord).filter(Boolean)) {
    words.add(w);
    words.add(w.replace(/(es|s)$/, ""));
  }
  // Code gives its own kinds of thing away.
  if (/["'`]/.test(text)) words.add("string");
  if (/\b\d+\b/.test(text)) words.add("number");
  if (/\/\/|\/\*/.test(text)) words.add("comment");
  return words;
}

interface CodeElement {
  key: string;
  label: string;
  /** How it is said, when not as a single word. */
  said?: RegExp;
  matches: (target: string) => boolean;
}

/** The pieces of code the narration may name: the lesson's own names, and punctuation by its spoken name. */
function codeElements(lesson: LessonScript): CodeElement[] {
  const code = [
    ...lesson.files.map((f) => f.content),
    ...lesson.beats.flatMap((b) => b.actions.flatMap((a) => (a.do === "type" ? [a.text] : a.do === "replace" ? [a.with] : []))),
  ].join("\n");
  const named: CodeElement[] = codeNames(lesson).map((key) => ({ key, label: key, matches: (t) => t.includes(key) }));
  const punctuation: CodeElement[] = ([
    { key: "quotes", label: "quotes", said: /\bquot(e|es|ation)\b/, matches: (t) => /["'`]/.test(t), present: /["'`]/ },
    { key: "semicolon", label: "semicolon", said: /\bsemi-?colons?\b/, matches: (t) => t.includes(";"), present: /;/ },
    { key: "parentheses", label: "parentheses", said: /\b(parenthes[ie]s|brackets?)\b/, matches: (t) => /[([]/.test(t), present: /[([]/ },
  ] as (CodeElement & { present: RegExp })[]).filter((e) => e.present.test(code)).map(({ present, ...el }) => el);
  return [...named, ...punctuation];
}

/** Names the lesson's code defines or calls, lower case, as they would be spoken. */
export function codeNames(lesson: LessonScript): string[] {
  const code = [
    ...lesson.files.map((f) => f.content),
    ...lesson.beats.flatMap((b) => b.actions.flatMap((a: Action) => (a.do === "type" ? [a.text] : a.do === "replace" ? [a.with] : []))),
  ].join("\n");
  const found = new Set<string>();
  for (const m of code.matchAll(/\b(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/g)) found.add(m[1]);
  for (const m of code.matchAll(/\.([A-Za-z_$][\w$]*)\s*\(/g)) found.add(m[1]);
  if (/\bconsole\b/.test(code)) found.add("console");
  return [...found].map(normalizeWord).filter((n) => n.length >= 3);
}

export function formatReport(lesson: LessonScript, findings: Finding[], extra: string[] = []): string {
  const timeline = compile(lesson);
  const lines = [
    `Lesson ${lesson.id}: ${lesson.beats.length} beats, ${seconds(timeline.durationMs)}`,
    `${findings.length + extra.length === 0 ? "PASS" : "FAIL"}`,
    ...findings.map((f) => `  [${f.rule}] ${f.message}`),
    ...extra.map((e) => `  [browser] ${e}`),
  ];
  return lines.join("\n");
}

export { clipId };
