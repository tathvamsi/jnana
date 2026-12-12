import { describe, expect, it } from "vitest";
import { highlight } from "./highlight";

describe("highlight", () => {
  it("keeps every character, in order", () => {
    const code = 'const learner = "Asha";\nlet n = 1; // one\n';
    expect(highlight(code, "index.js").map((p) => p.text).join("")).toBe(code);
  });
  it("marks keywords, strings, numbers and comments", () => {
    const kinds = new Map(highlight('const a = "x"; let n = 42; // note', "index.js").filter((p) => p.kind).map((p) => [p.text, p.kind]));
    expect(kinds.get("const")).toBe("keyword");
    expect(kinds.get('"x"')).toBe("string");
    expect(kinds.get("42")).toBe("number");
    expect(kinds.get("// note")).toBe("comment");
  });
  it("leaves a file it has no parser for as plain text", () => {
    expect(highlight("hello", "notes.txt")).toEqual([{ text: "hello" }]);
  });
});
