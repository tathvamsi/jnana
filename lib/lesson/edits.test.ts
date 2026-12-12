import { describe, expect, test } from "vitest";
import { applyEdit, resolveEdit, type EditStep, type Files } from "./edits";

const files: Files = new Map([["main.js", "one\ntwo\n"]]);

function run(step: EditStep) {
  const resolved = resolveEdit(files, step);
  if (!resolved.ok) throw new Error(resolved.error);
  return applyEdit(files, resolved.edit).get(step.file);
}

const type = (text: string, at?: number): EditStep => ({ kind: "type", file: "main.js", text, at });
const replace = (find: string, value: string): EditStep => ({
  kind: "replace",
  file: "main.js",
  find,
  with: value,
});

describe("edits", () => {
  test("type appends without a line number", () => {
    expect(run(type("three\n"))).toBe("one\ntwo\nthree\n");
  });

  test("type inserts at the start of a line", () => {
    expect(run(type("zero\n", 1))).toBe("zero\none\ntwo\n");
    expect(run(type("mid\n", 2))).toBe("one\nmid\ntwo\n");
    expect(run(type("end\n", 3))).toBe("one\ntwo\nend\n");
  });

  test("replace swaps the one match", () => {
    expect(run(replace("two", "2"))).toBe("one\n2\n");
  });

  test.each([
    ["line past the end", type("x", 4)],
    ["missing text", replace("nope", "x")],
    ["ambiguous text", replace("o", "x")],
    ["unknown file", { kind: "type", file: "other.js", text: "x" } as EditStep],
  ])("rejects %s", (_name, step) => {
    expect(resolveEdit(files, step).ok).toBe(false);
  });

  test("does not change the input", () => {
    run(type("x"));
    expect(files.get("main.js")).toBe("one\ntwo\n");
  });
});
