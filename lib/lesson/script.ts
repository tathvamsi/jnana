/**
 * LessonScript: what the AI writes. A lesson is a list of beats. A beat is one thing the
 * teacher says, with actions anchored to words inside it: "point" fires when the voice
 * reaches the phrase in `at`. The Zod schemas are the definition; the TypeScript types are inferred.
 */
import { z } from "zod";
import { applyEdit, resolveEdit, type Files } from "./edits";
import { findAnchor } from "./words";

// CodeMirror turns "\r\n" into "\n", which would shift every later offset.
const code = z.string().refine((s) => !s.includes("\r"), "use \\n line endings");
const prose = z.string().trim().min(1);
const path = z
  .string()
  .regex(/^[\w-]+(\.[\w-]+)+$/, "a file name such as main.js, without folders");

export const fileSchema = z.strictObject({ path, content: code });

export const testSchema = z.strictObject({
  /** Shown to the learner. */
  description: prose,
  /**
   * JavaScript expression, run in the preview after the learner's code and in
   * the same global scope. The test passes if it is truthy. `logs` holds the
   * console.log output as an array of strings.
   */
  assert: prose,
});

export const challengeSchema = z.strictObject({
  prompt: prose,
  /** A nudge the learner can ask for. It points the way without giving the answer. */
  hint: prose.optional(),
  /** Full contents of each file the learner has to change. */
  solution: z.array(fileSchema).min(1),
  tests: z.array(testSchema).min(1),
});

export const UI_TARGETS = ["run", "preview", "console", "tabs"] as const;

/** Something the teacher can point at or highlight: text in a file, whole lines, or a part of the page. */
export const targetSchema = z.union([
  z.strictObject({
    file: path.optional(),
    /** Text that appears in the file at that moment. */
    find: prose,
    /** Which match, counting from 1, when the text appears more than once. */
    occurrence: z.int().min(1).optional(),
  }),
  z.strictObject({ file: path.optional(), line: z.int().min(1), endLine: z.int().min(1).optional() }),
  z.strictObject({ ui: z.enum(UI_TARGETS) }),
]);

/** Every action fires when the voice reaches the phrase `at`, which must occur in the beat's `say`. */
const at = prose;

export const actionSchema = z.discriminatedUnion("do", [
  /** The teacher's pointer glides to the target, and clicks if asked. */
  z.strictObject({ do: z.literal("point"), at, target: targetSchema, click: z.boolean().optional() }),
  /** Marks code as selected for a moment while it is explained. */
  z.strictObject({ do: z.literal("highlight"), at, target: targetSchema, ms: z.int().min(500).max(10_000).optional() }),
  /** Types `text` as it is written (include "\n"). Without `line` it goes at the end; with it, at the start of that line. */
  z.strictObject({ do: z.literal("type"), at, file: path.optional(), text: code.min(1), line: z.int().min(1).optional() }),
  /** Replaces `find`, which must occur exactly once in the file. */
  z.strictObject({ do: z.literal("replace"), at, file: path.optional(), find: code.min(1), with: code }),
  /** Deletes `find`, which must occur exactly once in the file. */
  z.strictObject({ do: z.literal("delete"), at, file: path.optional(), find: code.min(1) }),
  /** Empties the file, as a teacher selects everything and deletes it, so the learner rebuilds it from memory. */
  z.strictObject({ do: z.literal("clearFile"), at, file: path.optional() }),
  z.strictObject({ do: z.literal("openFile"), at, file: path }),
  /** Scrolls the file so that this line is in view. */
  z.strictObject({ do: z.literal("scroll"), at, file: path.optional(), line: z.int().min(1) }),
  z.strictObject({ do: z.literal("run"), at }),
  z.strictObject({ do: z.literal("showPreview"), at }),
  z.strictObject({ do: z.literal("hidePreview"), at }),
  /** Pauses for the learner. */
  challengeSchema.extend({ do: z.literal("challenge"), at }),
]);

/** One recorded word, from forced alignment. Times are from the start of the beat's recording. */
export const wordTimingSchema = z.strictObject({ w: z.string(), startMs: z.int().min(0), endMs: z.int().min(0) });

/** The recorded narration of a beat, added by scripts/voice-lesson.ts. */
export const beatAudioSchema = z.strictObject({
  /** Path under /public. */
  src: z.string().regex(/^audio\/[a-z0-9-]+\/[\w-]+\.\w+$/),
  durationMs: z.int().positive(),
  /** When each word of `say` is spoken. Absent if the recording was not aligned. */
  words: z.array(wordTimingSchema).optional(),
});

export const beatSchema = z.strictObject({
  /** What the teacher says. It is read aloud, so write it as it is spoken. */
  say: prose,
  actions: z.array(actionSchema).default([]),
  /** Silence after the beat, before the next one. */
  // Accept older lesson files; compile() clamps their transition silence.
  pauseAfterMs: z.int().min(0).max(8000).default(180),
  audio: beatAudioSchema.optional(),
});

export const lessonScriptSchema = z
  .strictObject({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "a slug such as js-variables"),
    title: prose,
    topic: prose,
    /** The ideas this lesson teaches, in the words a teacher would use. The narration may speak of these and of the code, and of nothing else. */
    concepts: z.array(prose).optional(),
    level: z.enum(["beginner", "intermediate", "advanced"]),
    /** Programming language of the lesson. */
    language: z.enum(["javascript", "html", "css", "c", "cpp", "java", "python"]),
    /** Every file the lesson uses. The first one is open at the start. */
    files: z.array(fileSchema).min(1),
    beats: z.array(beatSchema).min(1),
  })
  // Replays the lesson so that a script the player cannot perform is rejected.
  .superRefine((script, ctx) => {
    const report = (message: string, at: (string | number)[]) =>
      ctx.addIssue({ code: "custom", message, path: at });

    let files: Files = new Map(script.files.map((f) => [f.path, f.content]));
    if (files.size !== script.files.length) report("file paths must be unique", ["files"]);
    let active = script.files[0].path;

    script.beats.forEach((beat, b) => {
      const ordered = actionsInSpokenOrder(beat);
      for (const { action, index } of ordered) {
        const where = ["beats", b, "actions", index];
        if (findAnchor(beat.say, action.at) === -1) {
          report(`"at" must be words that occur in the beat's "say": "${action.at}" does not`, [...where, "at"]);
          continue;
        }
        const file = "file" in action && action.file ? action.file : active;
        const known = (name: string) => files.has(name);

        switch (action.do) {
          case "type":
          case "replace": {
            if (!known(file)) { report(`unknown file "${file}"`, [...where, "file"]); break; }
            const resolved = resolveEdit(
              files,
              action.do === "type"
                ? { kind: "type", file, text: action.text, at: action.line }
                : { kind: "replace", file, find: action.find, with: action.with },
            );
            if (resolved.ok) { files = applyEdit(files, resolved.edit); active = file; }
            else report(resolved.error, where);
            break;
          }
          case "clearFile": {
            if (!known(file)) { report(`unknown file "${file}"`, [...where, "file"]); break; }
            const content = files.get(file) ?? "";
            if (content === "") { report(`${file} is already empty at that point`, where); break; }
            files = applyEdit(files, { file, from: 0, to: content.length, insert: "" });
            active = file;
            break;
          }
          case "delete": {
            if (!known(file)) { report(`unknown file "${file}"`, [...where, "file"]); break; }
            const resolved = resolveEdit(files, { kind: "replace", file, find: action.find, with: "" });
            if (resolved.ok) { files = applyEdit(files, resolved.edit); active = file; }
            else report(resolved.error, where);
            break;
          }
          case "openFile":
            if (known(action.file)) active = action.file;
            else report(`unknown file "${action.file}"`, [...where, "file"]);
            break;
          case "scroll":
            if (!known(file)) report(`unknown file "${file}"`, [...where, "file"]);
            break;
          case "point":
          case "highlight": {
            const problem = checkTarget(files, active, action.target);
            if (problem) report(problem, [...where, "target"]);
            break;
          }
          case "challenge":
            for (const { path: solved } of action.solution) {
              if (!known(solved)) report(`unknown file "${solved}"`, [...where, "solution"]);
            }
            break;
          default:
            break;
        }
      }
    });
  });

/** The actions of a beat in the order the voice reaches their phrases. Equal anchors keep the written order. */
export function actionsInSpokenOrder(beat: Pick<Beat, "say" | "actions">): { action: Action; index: number; word: number }[] {
  return beat.actions
    .map((action, index) => ({ action, index, word: findAnchor(beat.say, action.at) }))
    .sort((a, b) => a.word - b.word || a.index - b.index);
}

/** Why a target cannot be found in the files right now, or null if it can. */
export function checkTarget(files: Files, active: string, target: Target): string | null {
  if ("ui" in target) return null;
  const file = target.file ?? active;
  const content = files.get(file);
  if (content === undefined) return `unknown file "${file}"`;
  if ("line" in target) {
    const lines = content.split("\n").length;
    return target.line > lines || (target.endLine ?? 0) > lines ? `line ${target.endLine ?? target.line} is past the end of ${file}` : null;
  }
  let count = 0;
  for (let from = content.indexOf(target.find); from !== -1; from = content.indexOf(target.find, from + 1)) count++;
  if (count === 0) return `"${target.find}" is not in ${file} at that point`;
  if ((target.occurrence ?? 1) > count) return `"${target.find}" appears only ${count} time(s) in ${file}`;
  return null;
}

export type LessonFile = z.infer<typeof fileSchema>;
export type ChallengeTest = z.infer<typeof testSchema>;
export type Challenge = z.infer<typeof challengeSchema>;
export type Target = z.infer<typeof targetSchema>;
export type Action = z.infer<typeof actionSchema>;
export type Beat = z.infer<typeof beatSchema>;
export type BeatAudio = z.infer<typeof beatAudioSchema>;
export type LessonScript = z.infer<typeof lessonScriptSchema>;
