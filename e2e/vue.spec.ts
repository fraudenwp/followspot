import { expect, test, type Page } from "@playwright/test";

const URL = "http://localhost:5303";
const title = (page: Page) => page.locator("#fs-title").last();

test("the Vue layer tours across pages with live content", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && errors.push(m.text()));
  await page.goto(URL);
  await expect(page.locator(".fs-list small")).toHaveText("0 of 1");
  await page.locator("#start").click();
  await expect(title(page)).toHaveText("Inbox");
  await expect(page.locator("#start")).toHaveText("Tour running");
  await page.locator(".fs-next").click();
  await expect(page).toHaveURL(`${URL}/settings`);
  await expect(title(page)).toHaveText("Working hours");
  await page.locator("#count").click();
  await page.locator("#count").click();
  await expect(page.locator("#count")).toHaveText("Clicked 2");
  await expect.poll(() => page.evaluate(() => {
    const [a, b] = ["#hours", ".fs-ring"].map((s) => document.querySelector(s)!.getBoundingClientRect());
    return Math.max(Math.abs(a!.x - 8 - b!.x), Math.abs(a!.y - 8 - b!.y));
  })).toBeLessThan(1);

  // A reload goes on with the open step.
  await page.reload();
  await expect(title(page)).toHaveText("Working hours");
  await page.locator(".fs-next").click();
  await expect(page.locator("#result")).toHaveText("welcome done");
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await expect(page.locator(".fs-list small")).toHaveText("1 of 1");
  await expect(page.locator("#start")).toHaveText("Take the tour");
  expect(errors).toEqual([]);
});

test("a card slot replaces the whole card in Vue", async ({ page }) => {
  await page.goto(`${URL}/?card`);
  await page.locator("#ask").click();
  await expect(page.locator(".fs-card h3")).toHaveText("Just the inbox");
  await expect(page.locator(".fs-next")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Finish" })).toBeVisible();
  await page.getByRole("button", { name: "Enough" }).click();
  await expect(page.locator("#result")).toHaveText("custom skip");
  await expect(page.locator("#ask")).toHaveText("Short tour (skip)");
  await expect(page.locator(".fs-root")).toHaveCount(0);
});
