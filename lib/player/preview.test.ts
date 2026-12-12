import { expect, test } from "vitest";
import { buildPreview, hasPreview, PREVIEW_SOURCE, readConsoleMessage } from "./preview";

test("includes styles, markup and scripts, with the console bridge first", () => {
  const html = buildPreview(
    new Map([
      ["main.js", "run()"],
      ["index.html", "<h1>Hi</h1>"],
      ["style.css", "h1{}"],
    ]),
  );
  const order = ["console[kind]", "h1{}", "<h1>Hi</h1>", "run()"].map((s) => html.indexOf(s));
  expect(order).toEqual([...order].sort((a, b) => a - b));
  expect(order[0]).toBeGreaterThan(-1);
});

test("a JavaScript-only page has no placeholder, and no Preview tab", () => {
  const html = buildPreview(new Map([["index.js", "console.log('hi')"]]));
  expect(html).not.toContain("JavaScript is running");
  expect(hasPreview(["index.js"])).toBe(false);
  expect(hasPreview(["index.js", "index.html"])).toBe(true);
});

test("code cannot close its own script element", () => {
  const html = buildPreview(new Map([["main.js", 'const s = "</SCRIPT>";']]));
  expect(html).toContain('const s = "<\\/SCRIPT>";');
});

test("accepts only well-formed messages from the preview frame", () => {
  const frame = {} as Window;
  const data = { source: PREVIEW_SOURCE, line: { kind: "log", text: "hi" } };
  const good = { origin: "null", source: frame, data };
  expect(readConsoleMessage(good, frame)).toEqual({ kind: "log", text: "hi" });
  for (const bad of [
    { ...good, origin: "https://example.com" },
    { ...good, source: {} as Window },
    { ...good, data: null },
    { ...good, data: { ...data, source: "other" } },
    { ...good, data: { ...data, line: { kind: "table", text: "hi" } } },
    { ...good, data: { ...data, line: { kind: "log", text: 1 } } },
  ]) {
    expect(readConsoleMessage(bad, frame)).toBeNull();
  }
  expect(readConsoleMessage({ ...good, source: null }, null)).toBeNull();
});
