import { expect, test, type Page } from "@playwright/test";

// Without this the browser has no scrollbars that take up space, and nothing here could fail.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] }, viewport: { width: 1280, height: 2400 } });
test.skip(({ browserName }) => browserName === "firefox", "Firefox cannot be told to use wide scrollbars.");

const off = (page: Page, selector: string) => page.evaluate((s) => {
  const [a, b] = [document.querySelector(s)!.getBoundingClientRect(), document.querySelector(".fs-ring")!.getBoundingClientRect()];
  return Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2);
}, selector);
const filmed = async (page: Page, selector: string) => {
  await expect.poll(() => page.evaluate(() => new DOMMatrix(getComputedStyle(document.body).transform).a)).toBeGreaterThan(1.1);
  await expect.poll(() => page.evaluate(() => document.body.style.willChange)).toBe("");
  await expect.poll(() => off(page, selector)).toBeLessThan(1);
};
const bar = (page: Page) => page.evaluate(() => innerWidth - document.documentElement.clientWidth);
const begin = (page: Page) => page.evaluate(() => {
  window.tour = window.createTour({ camera: true, steps: [{ target: "#create", title: "One", content: "" }, { target: "#avatar", title: "Two", content: "" }] });
  window.tour.start();
});

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.tour);
  await page.addStyleTag({ content: "::-webkit-scrollbar { width: 15px; } ::-webkit-scrollbar-thumb { background: #888; }" });
});

test("the camera brings up no scrollbar on a page that does not scroll", async ({ page }) => {
  expect(await bar(page)).toBe(0);
  await begin(page);
  await filmed(page, "#create");
  expect(await bar(page)).toBe(0);
  await page.locator(".fs-next").click();
  await filmed(page, "#avatar");
  await page.locator(".fs-next").click();
  await expect(page.locator(".fs-root")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.getAttribute("style") || null)).toBeNull();
});

test("a page that gets longer during the tour can be scrolled, and the light stays on", async ({ page }) => {
  await begin(page);
  await filmed(page, "#create");
  await page.evaluate(() => {
    const more = Object.assign(document.createElement("div"), { id: "more" });
    more.style.height = "3000px";
    document.body.append(more);
  });
  await expect.poll(() => bar(page)).toBe(15);
  await filmed(page, "#create");
  await page.mouse.move(400, 1800);
  await page.mouse.wheel(0, 300);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
  await filmed(page, "#create");
  // Short again: the scrollbar may stay until the page is back at the top, but the light is right all along.
  await page.evaluate(() => document.querySelector("#more")!.remove());
  await filmed(page, "#create");
  await page.evaluate(() => scrollTo(0, 0));
  await expect.poll(() => bar(page)).toBe(0);
  await filmed(page, "#create");
});

test("a long page keeps its scrollbar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  expect(await bar(page)).toBe(15);
  await begin(page);
  await filmed(page, "#create");
  expect(await bar(page)).toBe(15);
});

test("a scrollbar that is always there stays", async ({ page }) => {
  await page.addStyleTag({ content: "html { overflow-y: scroll; }" });
  expect(await bar(page)).toBe(15);
  await begin(page);
  await filmed(page, "#create");
  expect(await bar(page)).toBe(15);
});
