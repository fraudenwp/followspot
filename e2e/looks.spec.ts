import { expect, test, type Page } from "@playwright/test";
import type { TourOptions } from "../src/tour.ts";

const settled = (page: Page, selector: string) =>
  expect.poll(() => page.evaluate((s) => {
    const a = document.querySelector(s)?.getBoundingClientRect();
    const b = document.querySelector(".fs-ring")?.getBoundingClientRect();
    return a && b ? Math.max(Math.abs(a.x - 8 - b.x), Math.abs(a.y - 8 - b.y)) : 999;
  }, selector), { timeout: 5000 }).toBeLessThan(1);
const begin = (page: Page, options: Partial<TourOptions> = {}) =>
  page.evaluate((o) => {
    window.tour = window.createTour({
      steps: [{ target: "#create", title: "One", content: "" }, { target: "#late", title: "Two", content: "", width: 420 }],
      ...(o as TourOptions),
    });
    window.tour.start();
  }, options as object);

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.tour);
});

test("follows a dark page", async ({ page }) => {
  await begin(page);
  await expect(page.locator(".fs-card")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  for (const mark of ["class", "data-theme", "data-fs-theme"]) {
    await page.evaluate((m) => document.documentElement.setAttribute(m, "dark"), mark);
    await expect(page.locator(".fs-card")).toHaveCSS("background-color", "rgb(30, 32, 39)");
    await page.evaluate((m) => document.documentElement.removeAttribute(m), mark);
  }
  await page.evaluate(() => document.documentElement.setAttribute("data-fs-theme", "auto"));
  await expect(page.locator(".fs-card")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator(".fs-card")).toHaveCSS("background-color", "rgb(30, 32, 39)");
});

test("motion changes the pace and the bounce, not the destination", async ({ page }) => {
  const run = async (motion: TourOptions["motion"]) => {
    await begin(page, { motion });
    await settled(page, "#create");
    await page.waitForTimeout(400);
    const result = await page.evaluate(async () => {
      window.tour.destroy();
      window.tour.start(document.querySelector("#create")!);
      const began = performance.now();
      let past = 0;
      let done = 0;
      window.tour.goTo(1);
      while (performance.now() - began < 2500) {
        await new Promise(requestAnimationFrame);
        const a = document.querySelector("#late")!.getBoundingClientRect();
        const b = document.querySelector(".fs-ring")!.getBoundingClientRect();
        const left = b.x + b.width / 2 - (a.x + a.width / 2);
        past = Math.max(past, -left);
        if (Math.abs(left) > 4) done = performance.now() - began;
      }
      return { past, done };
    });
    await settled(page, "#late");
    await page.evaluate(() => window.tour.destroy());
    return result;
  };
  const snappy = await run("snappy");
  const gentle = await run("gentle");
  expect(snappy.done).toBeLessThan(gentle.done * 0.7);
  if (page.viewportSize()!.width > 800) {
    const bouncy = await run({ bounce: 0.4 });
    expect(bouncy.past).toBeGreaterThan(gentle.past + 5);
  }
});

test("the beam reaches the light and lets clicks through", async ({ page }) => {
  await begin(page, { effect: "beam" });
  await settled(page, "#create");
  await page.waitForTimeout(500);
  const got = await page.evaluate(() => {
    const t = document.querySelector("#create")!.getBoundingClientRect();
    const cone = document.querySelector<HTMLElement>(".fs-rays i")!;
    const [, , tip] = cone.style.clipPath.match(/[-\d.]+px [-\d.]+px/g)!;
    const [tx, ty] = tip!.split(" ").map(parseFloat);
    const x = t.x + t.width / 2;
    return {
      off: Math.round(Math.abs(tx! - x) + Math.abs(ty! - t.y - t.height / 2)),
      hit: document.elementFromPoint(x, t.y + t.height / 2)!.id,
      dark: !!document.elementFromPoint(5, innerHeight - 5)!.closest(".fs-root"),
    };
  });
  expect(got).toEqual({ off: 0, hit: "create", dark: true });
});

test("confetti only for a finished tour, and it cleans up", async ({ page }) => {
  await begin(page, { celebrate: true });
  await settled(page, "#create");
  await page.evaluate(() => window.tour.skip());
  await expect(page.locator(".fs-burst")).toHaveCount(0);
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await begin(page, { celebrate: true });
  await settled(page, "#create");
  await page.locator(".fs-next").click();
  await settled(page, "#late");
  await page.locator(".fs-next").click();
  await expect(page.locator(".fs-burst i")).toHaveCount(46);
  await expect(page.locator(".fs-burst")).toHaveCount(0);
});

test("a step can have a wider card that still fits the screen", async ({ page }) => {
  await begin(page, { effect: "pulse" });
  await settled(page, "#create");
  await page.locator(".fs-next").click();
  await settled(page, "#late");
  const want = Math.min(420, page.viewportSize()!.width - 32);
  await expect.poll(() => page.evaluate(() => document.querySelector<HTMLElement>(".fs-card")!.offsetWidth)).toBeCloseTo(want, -0.5);
});

for (const dir of ["ltr", "rtl"]) {
  test(`text without a title makes room for the close button, ${dir}`, async ({ page }) => {
    await page.evaluate((d) => {
      document.documentElement.dir = d;
      const words = "Every row here is one order and you can open it. ".repeat(4);
      window.tour = window.createTour({ steps: [{ target: "#create", content: words }, { target: "#create", title: "Titled", content: words }] } as never);
      window.tour.start();
    }, dir);
    const overlap = () => page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector("#fs-body")!);
      const x = document.querySelector(".fs-close svg")!.getBoundingClientRect();
      return [...range.getClientRects()].some((r) => r.left < x.right && r.right > x.left && r.top < x.bottom && r.bottom > x.top);
    });
    await expect(page.locator("#fs-body")).toBeVisible();
    await page.waitForTimeout(1300);
    expect(await overlap()).toBe(false);
    // Only the first line is shorter.
    const widths = await page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector("#fs-body")!);
      const pane = document.querySelector(".fs-body")!.getBoundingClientRect();
      return [...range.getClientRects()].map((r) => pane.width - r.width);
    });
    expect(widths[0]).toBeGreaterThanOrEqual(23);
    expect(Math.min(...widths.slice(1))).toBeLessThan(widths[0]!);
  });
}
