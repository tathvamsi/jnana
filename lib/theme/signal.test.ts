import { describe, expect, it } from "vitest";
import { signalTokens, techs, textPairs } from "../../themes/signal-tokens";
import { contrast } from "./contrast";

describe("contrast", () => {
  it("is 21 for black on white and 1 for a colour on itself", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrast("#D7F36A", "#D7F36A")).toBe(1);
  });
});

describe("Signal passes WCAG AA in both modes", () => {
  for (const [mode, index] of [["light", 0], ["dark", 1]] as const) {
    for (const [fg, bg, min] of textPairs) {
      it(`${mode}: ${fg} on ${bg}`, () => {
        expect(contrast(signalTokens[fg][index], signalTokens[bg][index])).toBeGreaterThanOrEqual(min);
      });
    }
  }

  it("keeps its signal accent and mineral surfaces", () => {
    expect(signalTokens["--color-accent"]).toEqual(["#D7F36A", "#D7F36A"]);
    expect(signalTokens["--color-on-accent"]).toEqual(["#1B2608", "#1B2608"]);
    expect(signalTokens["--color-background-body"]).toEqual(["#F3F7F9", "#101820"]);
    expect(signalTokens["--color-border"]).toEqual(["#D2DDE5", "#34424D"]);
  });
});

const mix = (a: string, b: string, share: number) => {
  const parse = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [x, y] = [parse(a), parse(b)];
  return `#${x.map((v, i) => Math.round(v * share + y[i] * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
};

describe("technology colours", () => {
  it("has a token for every technology", () => {
    for (const tech of techs) expect(signalTokens[`--color-tech-${tech}`]).toBeDefined();
  });

  for (const [mode, index] of [["light", 0], ["dark", 1]] as const) {
    for (const tech of techs) {
      // Check readability for a gently tinted technology band.
      it(`${mode}: the title is readable on the ${tech} band`, () => {
        const band = mix(signalTokens[`--color-tech-${tech}`][index], signalTokens["--color-background-card"][index], 0.3);
        expect(contrast(signalTokens["--color-text-primary"][index], band)).toBeGreaterThanOrEqual(4.5);
      });
      it(`${mode}: the ink glyph shows on the solid ${tech} tile`, () => {
        expect(contrast(signalTokens["--color-on-accent"][index], signalTokens[`--color-tech-${tech}`][index])).toBeGreaterThanOrEqual(3);
      });
    }
  }
});
