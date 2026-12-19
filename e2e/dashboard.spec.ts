/**
 * The dashboard: behaviour, and screenshots at 1440x900, 1366x768 and 375x812 in both themes.
 * Update the screenshots with
 *   npx playwright test e2e/dashboard.spec.ts --update-snapshots
 */
import { expect, test, type Page } from "@playwright/test";

const STARTED = { lessons: { "js-hello-world": "done", "js-variables": "started" }, last: "js-variables", order: ["js-hello-world", "js-variables"], days: {} };

async function seed(page: Page, theme: "dark" | "light", { journey = true }: { journey?: boolean } = {}) {
  await page.addInitScript(([t, j]) => {
    if (window !== window.top) return;
    localStorage.setItem("codescrim-theme", t as string);
    localStorage.setItem("codescrim:profile", JSON.stringify({ xp: 240, streak: 3, lastDay: new Date().toLocaleDateString("en-CA"), awarded: [] }));
    if (j) localStorage.setItem("codescrim:journey", j as string);
  }, [theme, journey ? JSON.stringify(STARTED) : ""]);
}

const sizes = {
  "1440x900": { width: 1440, height: 900 },
  "1366x768": { width: 1366, height: 768 },
  "375x812": { width: 375, height: 812 },
} as const;

for (const [name, size] of Object.entries(sizes)) {
  for (const theme of ["dark", "light"] as const) {
    test.describe(`screenshots ${name} ${theme}`, () => {
      test.use({ viewport: size, hasTouch: name === "375x812" });
      const shot = async (page: Page, file: string) => {
        await page.evaluate(() => document.fonts.ready);
        await expect(page).toHaveScreenshot(`${file}.png`, { fullPage: true, animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.01, mask: [page.locator("time")] });
      };

      test("a learner with progress", async ({ page }) => {
        await seed(page, theme);
        await page.goto("/");
        await expect(page.getByTestId("dash-card").first()).toBeVisible();
        await shot(page, `dashboard-${name}-${theme}`);
      });

      test("a new learner", async ({ page }) => {
        await seed(page, theme, { journey: false });
        await page.goto("/?tab=discover");
        await expect(page.getByText("Step 1 of 2")).toBeVisible();
        await shot(page, `dashboard-new-${name}-${theme}`);
      });
    });
  }
}

test.describe("dashboard behaviour", () => {
  test.use({ viewport: { width: 1366, height: 768 } });
  const tab = (page: Page, name: string) => page.getByRole("tab", { name: new RegExp(`^${name}`) });
  const countOf = async (page: Page, name: string) => Number((await tab(page, name).textContent())!.match(/(\d+)\s*$/)![1]);
  const cards = (page: Page) => page.getByTestId("dash-card");

  test("each tab's count is the number of cards it shows, and the state lives in the address", async ({ page }) => {
    await seed(page, "dark");
    await page.goto("/");
    for (const name of ["Recent", "Discover", "Started", "Completed"]) {
      await tab(page, name).click();
      await expect(page).toHaveURL(name === "Recent" ? /\/$/ : new RegExp(`\\?tab=${name.toLowerCase()}$`));
      await expect(cards(page)).toHaveCount(await countOf(page, name));
    }

    await tab(page, "Started").click();
    await page.getByRole("combobox", { name: "Sort by" }).click();
    await page.getByRole("option", { name: "Newest" }).click();
    await expect(page).toHaveURL(/tab=started&sort=newest/);
    await page.getByRole("radio", { name: "List view" }).click();
    await expect(page).toHaveURL(/view=list/);
    await expect(page.getByRole("tabpanel")).toHaveAttribute("data-view", "list");

    await page.reload();
    await expect(tab(page, "Started")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("combobox", { name: "Sort by" })).toContainText("Newest");
    await expect(page.getByRole("tabpanel")).toHaveAttribute("data-view", "list");
  });

  test("opens the right state from a link, and arrow keys move between tabs", async ({ page }) => {
    await seed(page, "dark", { journey: false });
    await page.goto("/?tab=completed");
    await expect(tab(page, "Completed")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("Nothing finished yet.")).toBeVisible();
    await tab(page, "Completed").focus();
    await page.keyboard.press("ArrowLeft");
    await expect(tab(page, "Started")).toBeFocused();
  });

  test("filters the cards, and says so when nothing matches", async ({ page }) => {
    await seed(page, "dark");
    await page.goto("/");
    const filter = page.getByRole("searchbox", { name: "Filter results" });
    const total = await countOf(page, "Recent");
    await expect(filter).toHaveAttribute("placeholder", `Filter ${total} results...`);
    await filter.fill("variable");
    await expect(page).toHaveURL(/q=variable/);
    await expect.poll(() => cards(page).count()).toBeLessThan(total);
    await expect.poll(() => cards(page).count()).toBeGreaterThan(0);
    await filter.fill("python");
    await expect(page.getByText("matches “python”")).toBeVisible();
  });

  test("course cards link to the course, and the chip opens the exact lesson", async ({ page }) => {
    await seed(page, "dark");
    await page.goto("/");
    const card = cards(page).filter({ hasText: "Continue learning" });
    await expect(card).toContainText(/\d+% complete/);
    await expect(card.getByRole("link", { name: "Learn JavaScript" })).toHaveAttribute("href", "/course/learn-javascript");
    await expect(card.getByRole("link", { name: /Variables with let and const/ })).toHaveAttribute("href", "/lesson/js-variables");
    await expect(card.getByText("FREE")).toBeVisible();
    await expect(card.getByText("NEW")).toBeVisible();
  });

  test("a scrim card previews the finished code, with author, age and a PUBLIC badge", async ({ page }) => {
    await seed(page, "dark");
    await page.goto("/");
    const scrim = cards(page).filter({ hasText: "PUBLIC" }).filter({ hasText: "Variables with let and const" });
    await expect(scrim.getByLabel(/Code preview/)).toContainText("let");
    await expect(scrim).toContainText("PUBLIC");
    await expect(scrim).toContainText("CodeScrim AI");
    await expect(scrim.locator("time")).toContainText(/ago|just now/);
    await expect(scrim.getByRole("link", { name: "Variables with let and const", exact: true })).toHaveAttribute("href", "/lesson/js-variables");
  });

  test("a new learner answers two questions, or dismisses them", async ({ page }) => {
    await seed(page, "dark", { journey: false });
    await page.goto("/");
    await expect(page.getByText("Step 1 of 2")).toBeVisible();
    await expect(page.getByRole("heading", { name: "How did you find CodeScrim?" })).toBeVisible();
    const card = page.getByRole("region", { name: "Two quick questions" });
    for (const label of ["Friend", "College", "YouTube", "Instagram", "Search", "Other"]) await expect(card.getByRole("button", { name: label, exact: true })).toBeVisible();
    await card.getByRole("button", { name: "YouTube" }).click();
    await expect(page.getByText("Step 2 of 2")).toBeVisible();
    for (const label of ["Placements", "College exams", "Freelancing", "Just curious"]) await expect(card.getByRole("button", { name: label })).toBeVisible();
    await card.getByRole("button", { name: "Freelancing" }).click();
    await expect(card).toBeHidden();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("codescrim:onboarding")!));
    expect(saved).toEqual({ source: "YouTube", goal: "Freelancing" });
    await page.reload();
    await expect(card).toBeHidden();
  });

  test("the questions can be dismissed, and never show to a learner who has started", async ({ page }) => {
    await seed(page, "dark", { journey: false });
    await page.goto("/");
    await page.getByRole("button", { name: "Dismiss these questions" }).click();
    await expect(page.getByRole("region", { name: "Two quick questions" })).toBeHidden();

    const started = await page.context().newPage();
    await seed(started, "dark");
    await started.goto("/");
    await expect(started.getByRole("heading", { name: "Your Dashboard" })).toBeVisible();
    await expect(started.getByRole("region", { name: "Two quick questions" })).toBeHidden();
  });

  test("the sidebar shows the streak and a daily goal bar under the name", async ({ page }) => {
    await seed(page, "dark");
    await page.goto("/");
    const side = page.getByRole("navigation", { name: "Sidebar" });
    await expect(side).toContainText("Guest learner");
    await expect(side.getByRole("img", { name: /3 day streak/ })).toContainText("3-day streak");
    await expect(side.getByRole("progressbar", { name: "Daily goal" })).toHaveAttribute("aria-valuenow", "0");
  });
});
