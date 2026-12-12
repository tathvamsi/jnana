import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { verifyLesson } from "../lib/generate/verify";
import { lessonScriptSchema, type Step } from "../lib/lesson/script";

const example = lessonScriptSchema.parse(
  JSON.parse(readFileSync("content/lessons/js-variables.json", "utf8")),
);

const edit = (change: (challenge: Extract<Step, { kind: "challenge" }>) => Partial<Step>) => ({
  ...example,
  steps: example.steps.map((s) => (s.kind === "challenge" ? ({ ...s, ...change(s) } as Step) : s)),
});

test("the example lesson holds up in a browser", async () => {
  expect(await verifyLesson(example)).toEqual([]);
});

test("a wrong solution and tests that prove nothing are reported", async () => {
  const wrong = edit(() => ({ solution: [{ path: "index.js", content: "let color = 1;" }] }));
  expect((await verifyLesson(wrong)).join()).toContain("does not pass");

  const empty = edit(() => ({ tests: [{ description: "d", assert: "true" }] }));
  expect((await verifyLesson(empty)).join()).toContain("already pass");
});

test("broken and endless code in a run is reported", async () => {
  const withRun = (code: string) => ({
    ...example,
    steps: [
      { kind: "type", file: "index.js", text: code },
      { kind: "run" },
      ...example.steps.filter((s) => s.kind === "challenge"),
    ] as Step[],
  });
  expect((await verifyLesson(withRun("missing();"))).join()).toContain("run 1: the code fails");
  expect((await verifyLesson(withRun("while (true) {}"))).join()).toContain("never finishes");
});
