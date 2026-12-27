import { expect, test, type Page } from "@playwright/test";

const title = (page: Page) => page.locator("#fs-title").last();
const lit = (page: Page, selector: string) =>
  expect.poll(() => page.evaluate((s) => {
    const a = document.querySelector(s)!.getBoundingClientRect();
    const b = document.querySelector(".fs-ring")?.getBoundingClientRect();
    return b ? Math.max(Math.abs(a.x - 8 - b.x), Math.abs(a.y - 8 - b.y)) : 999;
  }, selector)).toBeLessThan(1);

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.tour);
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    window.ends = [];
    window.tour = window.createTour({
      steps: ["One", "Two", "Three"].map((title) => ({ target: "#create", title, content: "" })),
      remember: "solo",
      onEnd: (e) => window.ends.push(`${e.tour} ${e.reason}`),
    });
  });
});

test("highlights one thing after another, outside of any tour", async ({ page }) => {
  await page.evaluate(() => window.tour.highlight({ target: "#create", title: "Just this", content: "" }));
  await expect(title(page)).toHaveText("Just this");
  await lit(page, "#create");
  await expect(page.locator(".fs-next")).toHaveText("Done");
  await expect(page.locator(".fs-back")).toHaveClass(/off/);
  await page.evaluate(() => window.tour.highlight({ target: "#late", title: "Now this", content: "" }));
  await expect(title(page)).toHaveText("Now this");
  await lit(page, "#late");
  await page.locator(".fs-next").click();
  await expect(page.locator(".fs-root")).toHaveCount(0);
  expect(await page.evaluate(() => window.ends)).toEqual(["highlight close", "highlight done"]);
  // A reload has nothing to go on with, and the tour still counts as new.
  expect(await page.evaluate(() => [sessionStorage.length, window.tour.state.seen.default])).toEqual([0, undefined]);
});

test("a highlight closes the tour that was open", async ({ page }) => {
  await page.evaluate(() => window.tour.start());
  await expect(title(page)).toHaveText("One");
  await page.evaluate(() => window.tour.highlight({ target: "#late", title: "Look here", content: "" }));
  await expect(title(page)).toHaveText("Look here");
  await lit(page, "#late");
  expect(await page.evaluate(() => window.ends)).toEqual(["default close"]);
  await page.evaluate(() => window.tour.start());
  await expect(title(page)).toHaveText("One");
  await lit(page, "#create");
});

test("forward is to the left where people read that way", async ({ page }) => {
  await page.evaluate(() => {
    document.documentElement.dir = "rtl";
    window.tour.start();
  });
  await expect(title(page)).toHaveText("One");
  await lit(page, "#create");
  await page.keyboard.press("ArrowLeft");
  await expect(title(page)).toHaveText("Two");
  await page.keyboard.press("ArrowRight");
  await expect(title(page)).toHaveText("One");
  await page.keyboard.press("ArrowLeft");
  await expect(title(page)).toHaveText("Two");
  await page.waitForTimeout(700);
  const x = await page.evaluate(() => Object.fromEntries([".fs-next", ".fs-back", ".fs-dots", ".fs-close", ".fs-card"].map((s) => {
    const b = document.querySelector(s)!.getBoundingClientRect();
    return [s, b.x + b.width / 2];
  })));
  expect(x[".fs-next"]).toBeLessThan(x[".fs-back"]!);
  expect(x[".fs-back"]).toBeLessThan(x[".fs-dots"]!);
  expect(x[".fs-close"]).toBeLessThan(x[".fs-card"]!);
});

for (const [name, port] of [["React", 5302], ["Vue", 5303]] as const) {
  test(`${name} can highlight, too`, async ({ page }) => {
    await page.goto(`http://localhost:${port}/`);
    // The React example starts a tour by itself.
    if (port === 5302) await page.getByRole("button", { name: "Skip" }).click();
    await expect(page.locator(".fs-root")).toHaveCount(0);
    await page.locator("#where").click();
    await expect(page.locator(".fs-card")).toContainText("Right here");
    await expect(page.locator(".fs-card")).toContainText("Your inbox");
    await lit(page, "#inbox");
    await page.keyboard.press("Escape");
    await expect(page.locator(".fs-root")).toHaveCount(0);
  });
}
