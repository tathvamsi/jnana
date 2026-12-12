import { describe, expect, it } from "vitest";
import { compile } from "./compile";
import { lessonScriptSchema } from "./script";

describe("clearFile", () => {
  const base = {
    id: "clear-test", title: "T", topic: "T", level: "beginner", language: "javascript",
    files: [{ path: "index.js", content: "console.log(1);\nconsole.log(2);\n" }],
  } as const;
  it("selects everything, then deletes it, leaving the file empty", () => {
    const lesson = lessonScriptSchema.parse({
      ...base,
      beats: [{ say: "Clear it and start over now.", actions: [{ do: "clearFile", at: "Clear it" }] }],
    });
    const t = compile(lesson);
    const del = t.events.find((e) => e.type === "delete");
    expect(del).toMatchObject({ from: 0, to: base.files[0].content.length });
    expect(t.events.some((e) => e.type === "highlight")).toBe(true);
  });
  it("is rejected for a file that is already empty", () => {
    expect(
      lessonScriptSchema.safeParse({
        ...base,
        files: [{ path: "index.js", content: "" }],
        beats: [{ say: "Clear it.", actions: [{ do: "clearFile", at: "Clear" }] }],
      }).success,
    ).toBe(false);
  });
});
