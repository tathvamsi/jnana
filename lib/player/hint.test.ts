import { describe, expect, test } from "vitest";
import { hintFor } from "./hint";

const tests = [{ description: "color is green.", assert: "1" }, { description: "it is printed", assert: "1" }];

describe("hintFor", () => {
  test("prefers the lesson's hint", () => {
    expect(hintFor({ hint: "Use quotes.", tests })).toBe("Use quotes.");
  });

  test("falls back to the test descriptions", () => {
    expect(hintFor({ tests })).toBe("Your code needs to pass these checks: color is green; it is printed.");
    expect(hintFor({ tests: tests.slice(0, 1) })).toBe("Your code needs to pass this check: color is green.");
  });
});
