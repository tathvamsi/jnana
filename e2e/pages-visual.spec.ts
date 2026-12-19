/**
 * Screenshots of the learning pages: dashboard, courses, a course, career paths and topics.
 * Desktop and a 375x812 phone, in both themes. Update them with
 *   npx playwright test e2e/pages-visual.spec.ts --update-snapshots
 */
import { expect, test, type Page } from "@playwright/test";

const sizes = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 375, height: 812 },
} as const;

const pages = [
  ["dashboard", "/", "Your Dashboard"],
  ["courses", "/courses", "Pick your next build"],
  ["course", "/course/learn-javascript", "Learn JavaScript"],
  ["paths", "/paths", "Choose a direction"],
  ["topics", "/topics", "Start from a subject"],
] as const;

async function open(page: Page, theme: "dark" | "light", path: string, heading: string) {
  await page.addInitScript((t) => {
    if (window !== window.top) return;
    localStorage.setItem("codescrim-theme", t);
    // Fixed progress, so that the pages never change between runs.
    localStorage.setItem("codescrim:profile", JSON.stringify({ xp: 240, streak: 7, lastDay: new Date().toLocaleDateString("en-CA"), awarded: [] }));
    localStorage.setItem(
      "codescrim:journey",
      JSON.stringify({ lessons: { "js-hello-world": "done", "js-variables": "started" }, last: "js-variables", order: ["js-hello-world", "js-variables"] }),
    );
  }, theme);
  await page.goto(path);
  await expect(page.getByRole("heading", { name: new RegExp(heading, "i") }).first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

for (const [device, size] of Object.entries(sizes)) {
  for (const theme of ["dark", "light"] as const) {
    test.describe(`${device} ${theme}`, () => {
      test.use({ viewport: size, hasTouch: device === "mobile" });
      for (const [name, path, heading] of pages) {
        test(name, async ({ page }) => {
          await open(page, theme, path, heading);
          await expect(page).toHaveScreenshot(`${device}-${theme}-${name}.png`, { fullPage: true, animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.01 });
        });
      }
    });
  }
}
