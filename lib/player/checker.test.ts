import { createContext, runInContext } from "node:vm";
import { describe, expect, test } from "vitest";
import { allPassed, buildTestDocument, CHECK_SOURCE, friendlyError, readReport } from "./checker";

const tests = [
  { description: "color is green", assert: 'color === "green" // trailing comment' },
  { description: "green is printed", assert: 'logs.includes("green")' },
];

/**
 * Runs the document's scripts the way a page would. Node's vm stands in for the
 * browser; the real sandbox is covered by the Playwright tests.
 */
async function check(code: string) {
  const listeners: Record<string, (e?: unknown) => unknown> = {};
  let message: unknown;
  const context = createContext({
    console: { log() {}, info() {}, warn() {}, error() {} },
    parent: { postMessage: (data: unknown) => (message = data) },
    addEventListener: (type: string, listener: () => void) => (listeners[type] = listener),
    setTimeout: (fn: () => unknown) => fn(),
  });
  const html = buildTestDocument(new Map([["index.js", code]]), tests);
  for (const [, script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    try {
      runInContext(script, context);
    } catch (error) {
      listeners.error({ message: String(error) });
    }
  }
  listeners.load();
  await new Promise((resolve) => setImmediate(resolve));
  return readReport(message, tests)!;
}

describe("test document", () => {
  test("passes correct code", async () => {
    const report = await check('const color = "green"; console.log(color);');
    expect(allPassed(report)).toBe(true);
  });

  test("is not fooled by a learner variable called logs", async () => {
    const report = await check('const color = "green"; const logs = ["green"];');
    expect(report.results.map((r) => r.passed)).toEqual([true, false]);
  });

  test("reports an error in the learner's code", async () => {
    const report = await check("console.log(colour);");
    expect(allPassed(report)).toBe(false);
    expect(report.codeError).toContain("colour is not defined");
  });
});

describe("readReport", () => {
  test.each([
    ["nothing", null],
    ["another source", { source: "x", results: [{}, {}] }],
    ["too few results", { source: CHECK_SOURCE, results: [{}] }],
  ])("rejects %s", (_name, data) => {
    expect(readReport(data, tests)).toBeNull();
  });

  test("only a real true counts as a pass", () => {
    const data = { source: CHECK_SOURCE, results: [{ passed: "yes" }, null] };
    expect(readReport(data, tests)!.results.map((r) => r.passed)).toEqual([false, false]);
  });
});

test("explains common errors in plain words", () => {
  expect(friendlyError("ReferenceError: x is not defined")).toContain('"x"');
  expect(friendlyError("Uncaught SyntaxError: Invalid or unexpected token")).toContain("quote");
  expect(friendlyError("Error: odd")).toBe("Error: odd");
});
