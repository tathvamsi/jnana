import { describe, expect, it } from "vitest";
import { nilaTokens, techs, textPairs } from "../../themes/nila-tokens";
import { contrast } from "./contrast";

describe("contrast", () => {
  it("is 21 for black on white and 1 for a colour on itself", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrast("#34D399", "#34D399")).toBe(1);
  });
});

describe("Nila passes WCAG AA in both modes", () => {
  for (const [mode, index] of [["light", 0], ["dark", 1]] as const) {
    for (const [fg, bg, min] of textPairs) {
      it(`${mode}: ${fg} on ${bg}`, () => {
        expect(contrast(nilaTokens[fg][index], nilaTokens[bg][index])).toBeGreaterThanOrEqual(min);
      });
    }
  }

  it("keeps the brand colours the product specified", () => {
    expect(nilaTokens["--color-accent"]).toEqual(["#34D399", "#34D399"]);
    expect(nilaTokens["--color-on-accent"]).toEqual(["#0B0D10", "#0B0D10"]);
    expect(nilaTokens["--color-background-body"]).toEqual(["#F7F8FA", "#0B0D10"]);
    expect(nilaTokens["--color-border"]).toEqual(["#DCE1E8", "#262C35"]);
  });
});

const mix = (a: string, b: string, share: number) => {
  const parse = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [x, y] = [parse(a), parse(b)];
  return `#${x.map((v, i) => Math.round(v * share + y[i] * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
};

describe("technology colours", () => {
  it("has a token for every technology", () => {
    for (const tech of techs) expect(nilaTokens[`--color-tech-${tech}`]).toBeDefined();
  });

  for (const [mode, index] of [["light", 0], ["dark", 1]] as const) {
    for (const tech of techs) {
      // The thumbnail band is the brand colour at 30% over the card, with the title on top.
      it(`${mode}: the title is readable on the ${tech} band`, () => {
        const band = mix(nilaTokens[`--color-tech-${tech}`][index], nilaTokens["--color-background-card"][index], 0.3);
        expect(contrast(nilaTokens["--color-text-primary"][index], band)).toBeGreaterThanOrEqual(4.5);
      });
      it(`${mode}: the ink glyph shows on the solid ${tech} tile`, () => {
        expect(contrast(nilaTokens["--color-on-accent"][index], nilaTokens[`--color-tech-${tech}`][index])).toBeGreaterThanOrEqual(3);
      });
    }
  }
});
