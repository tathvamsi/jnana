import { describe, expect, it } from "vitest";
import { signalTokens } from "../../themes/signal-tokens";
import { TECHS, techOf } from "./tech";
import { TECH_GLYPHS } from "./tech-glyphs";

describe("techOf", () => {
  it("knows the technology names and their usual spellings", () => {
    expect(techOf("JavaScript")).toBe("javascript");
    expect(techOf("  Node.js ")).toBe("node");
    expect(techOf("PostgreSQL")).toBe("sql");
    expect(techOf("HTML5")).toBe("html");
  });
  it("returns null for a topic with no brand colour", () => {
    expect(techOf("Gardening")).toBeNull();
  });
  it("has a theme token for every technology, and a glyph or an icon for it", () => {
    for (const tech of TECHS) expect(signalTokens[`--color-tech-${tech}`]).toBeDefined();
    for (const tech of ["javascript", "python", "react", "html", "css", "node", "typescript", "c", "java"]) expect(TECH_GLYPHS[tech]).toMatch(/^M/);
  });
});
