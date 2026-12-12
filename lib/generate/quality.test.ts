import { describe, expect, it } from "vitest";
import { checkQuality, spokenInstructions } from "./quality";
import { lessonScriptSchema } from "../lesson/script";

const lesson = (say: string, actions: unknown[] = []) =>
  lessonScriptSchema.parse({
    id: "t",
    title: "T",
    topic: "T",
    level: "beginner",
    language: "javascript",
    files: [{ path: "index.js", content: "let a = 1;\n" }],
    beats: [{ say, actions }],
  });

const rules = (say: string, actions: unknown[] = []) => checkQuality(lesson(say, actions)).map((f) => f.rule);

describe("spokenInstructions", () => {
  it("finds verbs said as instructions", () => {
    expect(spokenInstructions("Now change the message. Then run it.")).toEqual(["change", "run"]);
    expect(spokenInstructions("Type the word, and add a semicolon.")).toEqual(["type", "add"]);
  });
  it("ignores the same words used otherwise", () => {
    expect(spokenInstructions("JavaScript can run in a browser, and what changed is the type of value.")).toEqual([]);
  });
});

describe("instruction-unmatched", () => {
  it("fails when the narration says run but nothing runs", () => {
    expect(rules("Now run the program.")).toContain("instruction-unmatched");
  });
  it("passes when a run action is in the beat", () => {
    expect(rules("Now run the program.", [{ do: "run", at: "run the program" }])).not.toContain("instruction-unmatched");
  });
  it("accepts typing for type and add, and replacing for change", () => {
    const type = { do: "type", at: "add a number", text: "a = 2;\n" };
    expect(rules("Now add a number.", [type])).not.toContain("instruction-unmatched");
    const replace = { do: "replace", at: "change the number", find: "1", with: "2" };
    expect(rules("Now change the number.", [replace])).not.toContain("instruction-unmatched");
  });
  it("fails when an add has only a pointer", () => {
    const point = { do: "point", at: "add a number", target: { find: "let" } };
    expect(rules("Now add a number.", [point])).toContain("instruction-unmatched");
  });
});

const WHY = "Every program starts with a message, and seeing one appear is how you know the computer listened to you. ".repeat(3);
const full = (beats: { say: string; actions?: unknown[] }[], over: object = {}) =>
  lessonScriptSchema.parse({
    id: "t", title: "Hello", topic: "Printing a message", level: "beginner", language: "javascript",
    files: [{ path: "index.js", content: "" }],
    beats: beats.map((b) => ({ actions: [], ...b })),
    ...over,
  });
const found = (l: ReturnType<typeof full>) => checkQuality(l).map((f) => f.rule);
const typeLog = { do: "type", at: "console", text: 'console.log("Hi");\n' };

describe("lesson-level rules", () => {
  it("fails code in the first 15 seconds, and passes after a why", () => {
    expect(found(full([{ say: "Now console.", actions: [typeLog] }]))).toContain("code-too-early");
    expect(found(full([{ say: WHY }, { say: "Now we add the console line.", actions: [{ ...typeLog, at: "add the console" }] }]))).not.toContain("code-too-early");
  });

  it("wants a prediction asked before the run, and a run after it", () => {
    const run = { do: "run", at: "run it" };
    const ahead = full([{ say: WHY }, { say: "Now we add the console line.", actions: [{ ...typeLog, at: "add the console" }] }, { say: "Predict the output. Then run it.", actions: [run] }]);
    expect(found(ahead)).not.toContain("predict-order");
    const early = full([{ say: WHY }, { say: "Now we add the console line.", actions: [{ ...typeLog, at: "add the console" }] }, { say: "Run it now. Then predict the output.", actions: [{ do: "run", at: "Run it now" }] }]);
    expect(found(early)).toContain("predict-order");
    const never = full([{ say: WHY }, { say: "Predict what happens.", actions: [] }]);
    expect(found(never)).toContain("predict-order");
  });

  it("wants the code named in a beat pointed at in that beat", () => {
    const base = [{ say: WHY }, { say: "Now we add the console line.", actions: [{ ...typeLog, at: "add the console" }] }];
    const talk = { say: "The semicolon ends the line and the console shows it." };
    expect(found(full([...base, talk]))).toContain("unpointed");
    // Typing a thing as it is named counts as showing it.
    expect(found(full(base))).not.toContain("unpointed");
    const pointed = { ...talk, actions: [{ do: "highlight", at: "semicolon", target: { find: ";" } }, { do: "point", at: "console shows", target: { find: "console" } }] };
    expect(found(full([...base, pointed]))).not.toContain("unpointed");
  });

  it("rejects narration about ideas the lesson does not have", () => {
    expect(found(full([{ say: WHY + " Later we will use variables." }]))).toContain("unknown-concept");
    expect(found(full([{ say: WHY }], { concepts: ["variables"] }))).not.toContain("unknown-concept");
  });

  it("fails a solution that is mentioned but never typed", () => {
    expect(found(full([{ say: WHY }, { say: "Here is the solution." }]))).toContain("solution-unshown");
  });

  describe("challenge staging", () => {
    const challenge = {
      do: "challenge", at: "Pause here", prompt: "Print Ready!", tests: [{ description: "prints", assert: "logs[0] === 'Ready!'" }],
      solution: [{ path: "index.js", content: 'console.log("Ready!");\n' }],
    };
    const lessonWith = (say: string, actions: unknown[]) =>
      full([
        { say: WHY },
        { say: "Now we add the console line.", actions: [{ ...typeLog, at: "add the console" }] },
        { say, actions },
      ]);

    it("wants the code cleared, the task typed as comments, and the challenge announced", () => {
      const bare = lessonWith("Now try it yourself. Pause here.", [challenge]);
      expect(checkQuality(bare).filter((f) => f.rule === "challenge-staging").length).toBe(2);
      const staged = lessonWith("Your turn. First I clear the file, then I write the task. Pause here.", [
        { do: "clearFile", at: "clear the file" },
        { do: "type", at: "write the task", text: "// Print the word Ready!\\n" },
        challenge,
      ]);
      expect(found(staged)).not.toContain("challenge-staging");
    });

    it("checks counting words against the code", () => {
      const wrong = lessonWith("Your turn. Clear it, write the task, and add a second console.log. Pause here.", [
        { do: "clearFile", at: "Clear it" },
        { do: "type", at: "write the task", text: "// task\\n" },
        challenge,
      ]);
      expect(found(wrong)).toContain("challenge-count");
    });

    it("wants the pause to coincide with 'pause here'", () => {
      const late = lessonWith(`Pause here if you like. ${WHY}`, [challenge]);
      expect(found(late)).toContain("pause-mismatch");
    });
  });
});
