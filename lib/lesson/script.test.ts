import { createContext, runInContext } from "node:vm";
import { describe, expect, test } from "vitest";
import example from "@/content/lessons/js-variables.json";
import { compile } from "./compile";
import { lessonScriptSchema, type Step } from "./script";

const withSteps = (steps: unknown[]) => ({ ...example, steps });

describe("example lesson", () => {
  const script = lessonScriptSchema.parse(example);
  const challenge = script.steps.find((s) => s.kind === "challenge") as Extract<Step, { kind: "challenge" }>;

  test("passes the schema and has a challenge", () => {
    expect(challenge.kind).toBe("challenge");
  });

  // Node's vm stands in for the browser preview. It is not a security sandbox.
  function passes(source: string) {
    const logs: string[] = [];
    const context = createContext({ logs, console: { log: (v: unknown) => logs.push(String(v)) } });
    runInContext(source, context);
    return challenge.tests.map((t) => {
      try {
        return Boolean(runInContext(t.assert, context));
      } catch {
        return false;
      }
    });
  }

  test("challenge tests pass for the solution", () => {
    expect(passes(challenge.solution[0].content)).toEqual([true, true]);
  });

  test("challenge tests fail before the learner does anything", () => {
    expect(passes('let pet = "dog";\nconsole.log(pet);\n')).toEqual([false, false]);
  });
});

describe("schema rejects", () => {
  test.each([
    ["an unknown step kind", withSteps([{ kind: "dance" }])],
    ["an unknown key", withSteps([{ kind: "run", speed: 2 }])],
    ["empty narration", withSteps([{ kind: "say", text: "  " }])],
    ["an unknown file", withSteps([{ kind: "open", file: "nope.js" }])],
    ["a replace with no match", withSteps([{ kind: "replace", file: "index.js", find: "x", with: "y" }])],
    ["CRLF line endings", withSteps([{ kind: "type", file: "index.js", text: "a\r\n" }])],
    ["duplicate files", { ...example, files: [...example.files, ...example.files] }],
    ["no steps", withSteps([])],
  ])("%s", (_name, input) => {
    expect(lessonScriptSchema.safeParse(input).success).toBe(false);
  });

  test("reports which step is wrong", () => {
    const result = lessonScriptSchema.safeParse(
      withSteps([{ kind: "run" }, { kind: "open", file: "nope.js" }]),
    );
    expect(result.error?.issues[0].path).toEqual(["steps", 1, "file"]);
  });
});

describe("challenge hint", () => {
  const base = JSON.parse(JSON.stringify(example));
  const withHint = (hint: unknown) => {
    const copy = JSON.parse(JSON.stringify(base));
    copy.steps.find((s: { kind: string }) => s.kind === "challenge").hint = hint;
    return lessonScriptSchema.safeParse(copy);
  };

  test("is optional, and must not be blank when given", () => {
    expect(lessonScriptSchema.safeParse(base).success).toBe(true);
    expect(withHint("Think about quotes.").success).toBe(true);
    expect(withHint("   ").success).toBe(false);
  });

  test("reaches the timeline", () => {
    const copy = JSON.parse(JSON.stringify(base));
    copy.steps.find((s: { kind: string }) => s.kind === "challenge").hint = "Think about quotes.";
    const event = compile(lessonScriptSchema.parse(copy)).events.find((e) => e.type === "challenge-start");
    expect(event?.type === "challenge-start" && event.challenge.hint).toBe("Think about quotes.");
  });
});
