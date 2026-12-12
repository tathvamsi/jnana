import { expect, test } from "@playwright/test";

test.describe("desktop navigation", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("the home route is the dashboard, and the old URL redirects", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Your Dashboard" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/$/);
  });

  test("the sidebar reaches career paths", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Career Paths" }).click();
    await expect(page).toHaveURL(/\/paths$/);
    await expect(page.getByRole("heading", { name: "Choose a direction" })).toBeVisible();
  });
});

test.describe("mobile navigation", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("opens the drawer and reaches courses", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Primary" })).toHaveCount(0);
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Courses" }).click();
    await expect(page).toHaveURL(/\/courses$/);
    await expect(page.getByRole("heading", { name: "Pick your next build" })).toBeVisible();
  });
});
