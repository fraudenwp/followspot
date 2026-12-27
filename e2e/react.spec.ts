import { expect, test, type Page } from "@playwright/test";

const onTarget = (page: Page, selector: string) =>
  expect.poll(() => page.evaluate((s) => {
    const a = document.querySelector(s)?.getBoundingClientRect();
    const b = document.querySelector(".fs-ring")?.getBoundingClientRect();
    return a && b ? Math.max(Math.abs(a.x - 8 - b.x), Math.abs(a.y - 8 - b.y)) : 999;
  }, selector), { timeout: 6000 }).toBeLessThan(1);

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !m.text().includes("404") && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

test("next: follows the user to a slow page and back", async ({ page }) => {
  await page.goto("http://localhost:5301/");
  await page.waitForLoadState("networkidle");
  await page.locator("#start").click();
  await onTarget(page, "#orders");
  await expect(page.locator("#fs-body b")).toHaveText("first");
  await page.locator(".fs-next").click();
  await expect(page).toHaveURL(/\/reports$/);
  await onTarget(page, "#weekly");
  await expect(page.locator("#fs-title")).toHaveText("Weekly report");
  await expect(page.locator(".fs-pane")).toHaveCount(1);
  await page.locator(".fs-back").click();
  await expect(page).toHaveURL(/5301\/$/);
  await onTarget(page, "#orders");
  await page.keyboard.press("Escape");
  await expect(page.locator(".fs-root")).toHaveCount(0);
});

test("vite: custom card keeps React state, routes work and the result is reported", async ({ page }) => {
  await page.goto("http://localhost:5302/");
  // Starts by itself on the first visit.
  await onTarget(page, "#inbox");
  await expect(page.locator("#start")).toHaveText("Tour running");
  await expect(page.locator(".fs-next")).toHaveCount(0);
  await page.getByText("Helpful?").click();
  await expect(page.getByText("Thanks!")).toBeVisible();
  // The card grows to its content even though React fills it later.
  await expect.poll(() => page.evaluate(() => {
    const card = document.querySelector<HTMLElement>(".fs-card")!;
    return Math.abs(card.offsetHeight - document.querySelector<HTMLElement>(".my-card")!.offsetHeight);
  })).toBeLessThan(2);
  await page.getByText("Continue").click();
  await expect(page).toHaveURL(/\/settings$/);
  await onTarget(page, "#hours");
  await page.getByText("Finish").click();
  await expect(page.locator("#result")).toHaveText("completed");
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await expect(page.locator("#start")).toHaveText("Take the tour");

  await page.goto("http://localhost:5302/");
  await page.waitForTimeout(600);
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await page.locator("#start").click();
  await onTarget(page, "#inbox");
  await page.getByText("Continue").click();
  await onTarget(page, "#hours");
  await page.reload();
  await onTarget(page, "#hours");
  await expect(page.getByText("2 of 2")).toBeVisible();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.locator("#result")).toHaveText("left early");

  await page.locator("#short").click();
  await onTarget(page, "#inbox");
  await expect(page.locator("#start")).toHaveText("Tour running");
  await page.getByText("Finish").click();
  await expect(page.locator("#short")).toHaveText("Inbox tour (done)");
});
