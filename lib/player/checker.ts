/**
 * Runs a challenge's tests against the learner's code in a hidden sandboxed
 * iframe. The results come from the same page as that code, so a learner could
 * fake them. They are only used for the learner's own progress.
 */
import type { Files } from "@/lib/lesson/edits";
import type { ChallengeTest } from "@/lib/lesson/script";
import { buildPreview } from "./preview";

export const CHECK_SOURCE = "codescrim-check";
export const TIMEOUT_MS = 3000;
/** Time for the learner's timers to finish after the page has loaded. */
const SETTLE_MS = 100;

export interface TestResult {
  description: string;
  passed: boolean;
  /** Why the test could not be evaluated, if it threw. */
  error?: string;
}

export interface CheckReport {
  results: TestResult[];
  /** The first uncaught error in the learner's code. */
  codeError?: string;
  timedOut?: boolean;
}

export function buildTestDocument(files: Files, tests: ChallengeTest[]): string {
  // One script per test, so a syntax error in one does not stop the others.
  // `logs` is a parameter so that a learner variable cannot replace it.
  const checks = tests.map(
    (test, i) =>
      `<script>__checks[${i}] = async (logs) => (\n${test.assert.replace(/<\/script/gi, "<\\/script")}\n);</script>`,
  );
  const setup = `<script>
var __checks = [];
const __logs = [], __log = console.log, __info = console.info;
let __codeError;
const __keep = (print) => (...args) => {
  __logs.push(args.map((a) => typeof a === "string" ? a : JSON.stringify(a) ?? String(a)).join(" "));
  print(...args);
};
console.log = __keep(__log);
console.info = __keep(__info);
addEventListener("error", (e) => { __codeError ??= e.message; });
addEventListener("load", () => setTimeout(async () => {
  const logs = [...__logs], results = [];
  for (let i = 0; i < ${tests.length}; i++) {
    try {
      if (!__checks[i]) throw new Error("This test is broken.");
      results.push({ passed: Boolean(await __checks[i]([...logs])) });
    } catch (e) {
      results.push({ passed: false, error: String(e) });
    }
  }
  parent.postMessage({ source: "${CHECK_SOURCE}", results, codeError: __codeError }, "*");
}, ${SETTLE_MS}));
</script>`;

  // The setup goes before the learner's scripts and the checks after them.
  const page = buildPreview(files, setup);
  return [page, ...checks].join("\n");
}

/** The report in a message from the test frame, or null if it is malformed. */
export function readReport(data: unknown, tests: ChallengeTest[]): CheckReport | null {
  const message = data as { source?: unknown; results?: unknown; codeError?: unknown } | null;
  const results = message?.results;
  if (message?.source !== CHECK_SOURCE) return null;
  if (!Array.isArray(results) || results.length !== tests.length) return null;
  return {
    results: tests.map(({ description }, i) => ({
      description,
      passed: results[i]?.passed === true,
      error: typeof results[i]?.error === "string" ? results[i].error : undefined,
    })),
    codeError: typeof message.codeError === "string" ? message.codeError : undefined,
  };
}

export const allPassed = (report: CheckReport) =>
  report.results.length > 0 && report.results.every((r) => r.passed);

/** Plain words for the error messages beginners meet most. */
export function friendlyError(error: string): string {
  const text = error.replace(/^Uncaught /, "");
  const missing = /^ReferenceError: (\S+) is not defined/.exec(text);
  if (missing) return `Nothing called "${missing[1]}" exists yet. Check the spelling.`;
  if (text.startsWith("SyntaxError")) {
    return "JavaScript cannot read part of the code. Look for a missing quote or bracket.";
  }
  if (text.startsWith("TypeError: Assignment to constant")) {
    return "A const cannot be changed. Use let if the value needs to change.";
  }
  return text;
}

export function runTests(files: Files, tests: ChallengeTest[]): Promise<CheckReport> {
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.setAttribute("aria-hidden", "true");
    frame.title = "Challenge tests";
    // Off screen rather than hidden, so that tests can measure the layout.
    frame.style.cssText = "position:fixed;left:-10000px;top:0;width:800px;height:600px";

    const finish = (report: CheckReport) => {
      clearTimeout(timer);
      window.removeEventListener("message", receive);
      frame.remove();
      resolve(report);
    };
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow || event.origin !== "null") return;
      const report = readReport(event.data, tests);
      if (report) finish(report);
    };
    const timer = setTimeout(() => {
      const results = tests.map(({ description }) => ({ description, passed: false }));
      finish({ results, timedOut: true });
    }, TIMEOUT_MS);

    window.addEventListener("message", receive);
    frame.srcdoc = buildTestDocument(files, tests);
    document.body.append(frame);
  });
}
