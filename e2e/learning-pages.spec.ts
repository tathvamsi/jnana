import { expect, test, type Page } from "@playwright/test";

const seed = (page: Page, journey: object) =>
  page.addInitScript((j) => {
    if (window !== window.top) return;
    if (!localStorage.getItem("codescrim:journey")) localStorage.setItem("codescrim:journey", JSON.stringify(j));
  }, journey);

test.describe("app shell", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  const sidebar = (page: Page) => page.getByRole("navigation", { name: "Sidebar" });

  test("has the sidebar sections, and no links in the top bar", async ({ page }) => {
    await page.goto("/");
    const primary = page.getByRole("navigation", { name: "Primary" });
    for (const name of ["Home", "Topics", "Courses", "Career Paths", "Ask AI"]) {
      await expect(primary.getByRole("link", { name: new RegExp(`^${name}`) })).toBeVisible();
    }
    await expect(primary.getByText("BETA")).toBeVisible();
    await expect(primary.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    await expect(sidebar(page).getByRole("group", { name: "Following" })).toBeVisible();
    const more = page.getByRole("navigation", { name: "More" });
    for (const name of ["Teams", "Docs", "Roadmap", "Support"]) await expect(more.getByRole("link", { name })).toBeVisible();
    await page.getByRole("button", { name: "Show more" }).click();
    await expect(more.getByRole("link", { name: "Design system" })).toBeVisible();
    await expect(sidebar(page).getByRole("link", { name: "Privacy" })).toBeVisible();
    await expect(sidebar(page).getByRole("link", { name: "Terms" })).toBeVisible();
    await expect(sidebar(page).getByRole("link", { name: "Join the community" })).toBeVisible();
    // The top bar holds search and the theme button, not section links.
    await expect(page.getByRole("navigation", { name: "Top navigation" }).getByRole("link", { name: /Topics|Courses|Docs/ })).toHaveCount(0);
  });

  test("lists the courses the learner has started under Following", async ({ page }) => {
    await seed(page, { lessons: { "js-variables": "started" }, last: "js-variables", order: ["js-variables"], days: {} });
    await page.goto("/");
    await expect(sidebar(page).getByRole("group", { name: "Following" }).getByRole("link", { name: "Learn JavaScript" })).toBeVisible();
  });

  test("collapses to icons and remembers it", async ({ page }) => {
    await page.goto("/");
    const side = sidebar(page);
    const wide = (await side.boundingBox())!.width;
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect.poll(async () => (await side.boundingBox())!.width).toBeLessThan(wide / 2);
    await page.reload();
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  });

  test("shows a dismissible announcement and remembers it", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText(/^New course: /)).toBeVisible();
    await page.getByRole("button", { name: "Dismiss announcement" }).click();
    await expect(page.getByText(/^New course: /)).toBeHidden();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Your Dashboard" })).toBeVisible();
    await expect(page.getByText(/^New course: /)).toBeHidden();
  });

  test("Ctrl+K opens the command palette, which finds a lesson and opens it", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("heading", { name: "Your Dashboard" }).click();
    await page.keyboard.press("Control+k");
    const palette = page.getByRole("dialog", { name: "Search" });
    await expect(palette).toBeVisible();
    const input = palette.locator("input").first();
    await expect(input).toBeFocused();
    await input.fill("variables with let");
    await expect(palette).toContainText("Variables with let and const");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/lesson\/js-variables$/);
  });

  test("the search field opens the palette, and Escape closes it", async ({ page }) => {
    await page.goto("/courses");
    await page.getByRole("navigation", { name: "Top navigation" }).getByRole("searchbox", { name: "Search" }).click();
    await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Search" })).toBeHidden();
  });

  test("every section opens a real page", async ({ page }) => {
    for (const [path, heading] of [["/topics", "Start from a subject"], ["/teams", "Learning together"], ["/docs", "How CodeScrim works"], ["/support", "Free, and staying free"], ["/ask", "Ask while you learn"], ["/roadmap", "What is planned"], ["/privacy", "Your data stays with you"], ["/terms", "Plain terms"]] as const) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    }
  });
});

test.describe("catalogue", () => {
  test("filters with counts, and searches", async ({ page }) => {
    await page.goto("/courses");
    const chips = page.getByRole("group", { name: "Filter courses" });
    for (const label of ["All", "Paths", "Free", "New"]) await expect(chips.getByRole("button", { name: new RegExp(`^${label}`) })).toContainText("1");
    await expect(page.getByTestId("course-tile")).toHaveCount(1);
    await expect(page.getByTestId("course-tile")).toContainText("modules");
    await page.getByRole("searchbox", { name: "Search courses" }).fill("python");
    await expect(page.getByText("No courses match that yet.").first()).toBeVisible();
    await page.getByRole("searchbox", { name: "Search courses" }).fill("javascript");
    await expect(page.getByTestId("course-tile")).toHaveCount(1);
  });
});

test.describe("course page", () => {
  test("shows the title row, start button, modules with progress and reviews", async ({ page }) => {
    await seed(page, { lessons: { "js-hello-world": "done", "js-variables": "started" }, last: "js-variables", order: ["js-hello-world", "js-variables"] });
    await page.goto("/course/learn-javascript");
    await expect(page.getByRole("heading", { level: 1, name: "Learn JavaScript" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Course facts" })).toContainText("8 hours");
    await expect(page.getByRole("link", { name: /Resume/ })).toHaveAttribute("href", "/lesson/js-variables");
    await expect(page.getByText("WHO IT'S FOR")).toBeVisible();
    await expect(page.getByText("WHAT YOU'LL BUILD")).toBeVisible();
    const trigger = page.locator("button[aria-expanded]").filter({ hasText: /\d+\/\d+/ }).first();
    await expect(trigger).toContainText(/1\/\d+/);
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByText("No reviews yet.").first()).toBeVisible();
    await expect(page.getByText("YOUR NARRATOR")).toBeVisible();
  });
});

test.describe("lesson splash and workspace", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("shows the splash, then plays and records progress", async ({ page }) => {
    await page.goto("/lesson/js-variables");
    const splash = page.getByRole("region", { name: "Lesson start" });
    await expect(splash).toContainText("Lesson 2 of 84");
    await expect(splash.getByRole("list", { name: "Lessons in this module" })).toBeVisible();
    await splash.getByRole("button", { name: "Start lesson" }).click();
    await expect(splash).toBeHidden();
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    const journey = await page.evaluate(() => JSON.parse(localStorage.getItem("codescrim:journey")!));
    expect(journey.lessons["js-variables"]).toBe("started");
  });

  test("has file tabs, panel toggles, mute and a breadcrumb with the time", async ({ page }) => {
    await page.goto("/lesson/js-variables");
    await page.getByRole("button", { name: "Explore the code first" }).click();
    await expect(page.getByRole("tab", { name: "index.js" })).toHaveAttribute("aria-selected", "true");
    const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(crumbs).toContainText("Learn JavaScript");
    await expect(page.getByLabel("Lesson time")).toContainText("0:00 /");

    const preview = page.getByLabel("Live preview");
    await expect(preview.locator(".pl-panel-body")).toBeVisible();
    await page.getByRole("group", { name: "Panels" }).getByRole("button", { name: "Preview" }).click();
    await expect(preview.locator(".pl-panel-body")).toBeHidden();
    await page.getByRole("group", { name: "Panels" }).getByRole("button", { name: "Console" }).click();
    await expect(page.getByLabel("Console panel").locator(".pl-panel-body")).toBeHidden();

    const mute = page.getByRole("button", { name: "Mute" });
    await mute.click();
    await expect(page.getByRole("button", { name: "Unmute" })).toBeVisible();
    expect(await page.locator("audio").evaluate((a: HTMLAudioElement) => a.muted)).toBe(true);
  });
});
