import { expect, test } from "@playwright/test";

test("the site tours itself", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:5401/");
  await page.locator("#start").click();
  for (const id of ["#move", "#go", "#fader-3", "#cue-19", "#gels", "#install"]) {
    await expect.poll(() => page.evaluate((s) => {
      const a = document.querySelector(s)!.getBoundingClientRect();
      const b = document.querySelector(".fs-ring")!.getBoundingClientRect();
      return Math.max(Math.abs(a.x - 8 - b.x), Math.abs(a.y - 8 - b.y));
    }, id)).toBeLessThan(1);
    if (id === "#fader-3") {
      await page.locator("#fader-3 input").fill("12");
      await expect(page.locator("#fader-3 output")).toHaveText("12");
    }
    if (id === "#gels") await page.getByRole("button", { name: "Moss green" }).click();
    await page.locator(".fs-next").click();
  }
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await expect(page.locator("#start")).toHaveCSS("background-color", "rgb(31, 143, 95)");

  await page.getByRole("button", { name: "Mash Next and Back" }).click();
  await expect(page.locator("#fs-title")).toHaveText("Then a tall fader", { timeout: 6000 });
  await page.waitForTimeout(600);
  await expect(page.locator("#fs-title")).toHaveText("Then a tall fader");
  await expect(page.locator(".fs-pane")).toHaveCount(1);
  expect(errors).toEqual([]);
});
