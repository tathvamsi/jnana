/**
 * The first lesson format: a flat list of steps that alternate "say" and "type". Lessons written in it
 * are turned into beats when they are read, so the rest of the code knows only one format.
 */
import { z } from "zod";
import { beatAudioSchema, challengeSchema, fileSchema, lessonScriptSchema, type Action, type Beat, type LessonScript } from "./script";
import { wordsOf } from "./words";

const code = z.string().refine((s) => !s.includes("\r"), "use \\n line endings");
const prose = z.string().trim().min(1);
const path = z.string().regex(/^[\w-]+(\.[\w-]+)+$/);

const stepSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("say"), text: prose, audio: z.strictObject({ src: beatAudioSchema.shape.src, durationMs: z.int().positive() }).optional() }),
  z.strictObject({ kind: z.literal("type"), file: path, text: code.min(1), at: z.int().min(1).optional() }),
  z.strictObject({ kind: z.literal("replace"), file: path, find: code.min(1), with: code }),
  z.strictObject({ kind: z.literal("open"), file: path }),
  z.strictObject({ kind: z.literal("run") }),
  challengeSchema.extend({ kind: z.literal("challenge") }),
]);

export const legacyScriptSchema = z.strictObject({
  id: z.string(),
  title: prose,
  topic: prose,
  level: z.enum(["beginner", "intermediate", "advanced"]),
  language: z.enum(["javascript", "html", "css", "c", "cpp", "java", "python"]),
  files: z.array(fileSchema).min(1),
  steps: z.array(stepSchema).min(1),
});
export type LegacyScript = z.infer<typeof legacyScriptSchema>;

/** Every step that follows a "say" is anchored to that sentence's first word, so it fires as the sentence starts. */
export function lessonFromSteps(legacy: LegacyScript): LessonScript {
  const beats: Beat[] = [];
  const waiting: Action[] = [];
  const anchorOf = (say: string) => wordsOf(say)[0] ?? say;

  const add = (step: Exclude<LegacyScript["steps"][number], { kind: "say" }>, at: string): Action => {
    switch (step.kind) {
      case "type": return { do: "type", at, file: step.file, text: step.text, ...(step.at === undefined ? {} : { line: step.at }) };
      case "replace": return { do: "replace", at, file: step.file, find: step.find, with: step.with };
      case "open": return { do: "openFile", at, file: step.file };
      case "run": return { do: "run", at };
      default: { const { kind: _kind, ...challenge } = step; return { do: "challenge", at, ...challenge }; }
    }
  };

  for (const step of legacy.steps) {
    if (step.kind === "say") {
      const at = anchorOf(step.text);
      beats.push({
        say: step.text,
        actions: waiting.splice(0).map((a) => ({ ...a, at })),
        pauseAfterMs: 300,
        ...(step.audio ? { audio: step.audio } : {}),
      });
    } else if (beats.length === 0) {
      waiting.push(add(step, ""));
    } else {
      const last = beats[beats.length - 1];
      last.actions.push(add(step, anchorOf(last.say)));
    }
  }
  // Code before any narration: the lesson opens with its title.
  if (waiting.length) beats.unshift({ say: legacy.title, actions: waiting.map((a) => ({ ...a, at: anchorOf(legacy.title) })), pauseAfterMs: 300 });

  const { steps: _steps, ...rest } = legacy;
  return lessonScriptSchema.parse({ ...rest, beats });
}

/** Reads a lesson file in either format. */
export function parseLesson(data: unknown): LessonScript {
  if (typeof data === "object" && data !== null && "steps" in data) return lessonFromSteps(legacyScriptSchema.parse(data));
  return lessonScriptSchema.parse(data);
}
