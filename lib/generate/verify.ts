/**
 * Tries a lesson out in a real browser: every run must work, the solution must
 * pass the challenge tests, and the tests must not pass before it is solved.
 * The code runs only in sandboxed iframes, as it does for a learner.
 */
import { chromium, type Page } from "@playwright/test";
import type { Files } from "../lesson/edits";
import { compile } from "../lesson/compile";
import type { ChallengeTest, LessonScript } from "../lesson/script";
import { stateAt } from "../lesson/state";
import {
  allPassed,
  buildTestDocument,
  CHECK_SOURCE,
  friendlyError,
  readReport,
  TIMEOUT_MS,
  type CheckReport,
} from "../player/checker";

const HOST = "http://lesson.invalid/";

async function check(page: Page, files: Files, tests: ChallengeTest[]): Promise<CheckReport | null> {
  // A string, not a function: the TypeScript runner adds helpers to functions
  // that the page does not have.
  const data = await page.evaluate(`new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    const done = (value) => {
      frame.remove();
      resolve(value);
    };
    // Console lines arrive too, so only the report ends the wait.
    addEventListener("message", (e) => {
      if (e.source === frame.contentWindow && e.data?.source === ${JSON.stringify(CHECK_SOURCE)}) done(e.data);
    });
    setTimeout(() => done(null), ${TIMEOUT_MS});
    frame.srcdoc = ${JSON.stringify(buildTestDocument(files, tests))};
    document.body.append(frame);
  })`);
  return readReport(data, tests);
}

export async function verifyLesson(lesson: LessonScript): Promise<string[]> {
  const timeline = compile(lesson);
  // The full browser runs sandboxed frames apart, so an endless loop times out.
  const browser = await chromium.launch({ channel: "chromium" });
  try {
    const page = await browser.newPage();
    // The host page needs a real address: Chromium crashes on a sandboxed frame
    // in a blank page. It is served from here, and nothing else gets out.
    await page.route("**/*", (route) =>
      route.request().url() === HOST
        ? route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" })
        : route.abort(),
    );
    await page.goto(HOST);
    const errors: string[] = [];
    const filesAt = (ms: number) => stateAt(timeline, lesson.files, ms).files;

    let runs = 0;
    for (const event of timeline.events) {
      if (event.type === "run") {
        runs++;
        const report = await check(page, filesAt(event.atMs), []);
        if (!report) errors.push(`run ${runs}: the code never finishes`);
        else if (report.codeError) {
          errors.push(`run ${runs}: the code fails. ${friendlyError(report.codeError)}`);
        }
      } else if (event.type === "challenge-start") {
        const { solution, tests } = event.challenge;
        const before = filesAt(event.atMs);
        const solved = new Map([...before, ...solution.map((f) => [f.path, f.content] as const)]);

        const after = await check(page, solved, tests);
        if (!after) errors.push("challenge: the solution never finishes");
        else {
          if (after.codeError) errors.push(`challenge: the solution fails. ${after.codeError}`);
          for (const result of after.results.filter((r) => !r.passed)) {
            const why = result.error ? ` (${result.error})` : "";
            errors.push(`challenge: the solution does not pass "${result.description}"${why}`);
          }
        }
        const unsolved = await check(page, before, tests);
        if (unsolved && allPassed(unsolved)) {
          errors.push("challenge: the tests already pass before the learner changes anything");
        }
      }
    }
    return errors;
  } finally {
    await browser.close();
  }
}
