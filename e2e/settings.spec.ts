import { expect, test, type Page } from "@playwright/test";

const title = (page: Page) => page.locator("#fs-title").last();
const settled = (page: Page, selector: string) =>
  expect.poll(() => page.evaluate((s) => {
    const a = document.querySelector(s)?.getBoundingClientRect();
    const b = document.querySelector(".fs-ring")?.getBoundingClientRect();
    return a && b ? Math.max(Math.abs(a.x - 8 - b.x), Math.abs(a.y - 8 - b.y)) : 999;
  }, selector), { timeout: 4000 }).toBeLessThan(1);

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.tour);
});

test("the page stays put for a target in a sticky header", async ({ page }) => {
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("afterbegin", `<div style="position:sticky;top:0;z-index:5;height:50px;background:#fff"><button id="stuck">Menu</button></div>`);
    document.body.style.minHeight = "4000px";
    window.scrollTo(0, 1450);
    window.tour = window.createTour({ steps: [{ target: "#stuck", title: "One", content: "" }, { target: "#create", title: "Two", content: "" }] });
    window.tour.start();
  });
  await settled(page, "#stuck");
  expect(await page.evaluate(() => scrollY)).toBe(1450);
  // The light holds on while the user scrolls below the header.
  const off = await page.evaluate(async () => {
    let worst = 0;
    for (let i = 0; i < 20; i++) {
      window.scrollBy(0, 40);
      await new Promise(requestAnimationFrame);
      worst = Math.max(worst, Math.abs(document.querySelector("#stuck")!.getBoundingClientRect().y - 8 - document.querySelector(".fs-ring")!.getBoundingClientRect().y));
    }
    return worst;
  });
  expect(off).toBeLessThan(1);
  await page.locator(".fs-next").click();
  await settled(page, "#create");
});

test("scroll: false and scrollOffset decide how the page moves", async ({ page }) => {
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", `<div style="height:3000px"></div><button id="deep" style="height:40px">Deep</button><div style="height:3000px"></div>`);
    window.tour = window.createTour({
      scrollOffset: 200,
      steps: [
        { target: "#deep", title: "Still", content: "", scroll: false },
        { title: "Middle", content: "" },
        { target: "#deep", title: "Go", content: "" },
      ],
    });
    window.tour.start();
  });
  await expect(title(page)).toHaveText("Still");
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.locator(".fs-next").click();
  await page.evaluate(() => window.scrollTo(0, document.querySelector("#deep")!.getBoundingClientRect().y - 150));
  await page.locator(".fs-next").click();
  await settled(page, "#deep");
  // 150 from the top is inside the 200 to keep free, so it had to scroll.
  await expect.poll(() => page.evaluate(() => document.querySelector("#deep")!.getBoundingClientRect().y)).toBeGreaterThan(195);
});

test("onMissing tells which targets never came, optional ones too", async ({ page }) => {
  await page.evaluate(() => {
    window.log = [];
    window.tour = window.createTour({
      wait: 200,
      onMissing: ({ tour, index, target }) => window.log.push(`${tour} ${index} ${target}`),
      steps: [
        { target: "#create", title: "One", content: "" },
        { target: "#gone", title: "Two", content: "", optional: true, wait: 100 },
        { target: "#lost", title: "Three", content: "" },
      ],
    });
    window.tour.start();
  });
  await expect(title(page)).toHaveText("One");
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Three");
  expect(await page.evaluate(() => window.log)).toEqual(["default 1 #gone", "default 2 #lost"]);
});

test("a tour can have settings of its own, also when the light goes straight on to it", async ({ page }) => {
  await page.evaluate(() => {
    window.tour = window.createTour({
      outside: "ignore",
      tours: {
        plain: [{ target: "#create", title: "Plain", content: "" }, { target: "#search", title: "Plain 2", content: "" }],
        loud: { outside: "close", padding: 2, effect: "beam", progress: "text", steps: [{ target: "#create", title: "Loud", content: "" }, { target: "#search", title: "Loud 2", content: "" }] },
      },
    });
    window.tour.start();
  });
  await settled(page, "#create");
  await expect(page.locator(".fs-rays")).toBeHidden();
  await page.mouse.click(4, 300);
  await expect(title(page)).toHaveText("Plain");
  await page.evaluate(() => window.tour.start(null, 0, "loud"));
  await expect(title(page)).toHaveText("Loud");
  await expect(page.locator(".fs-count")).toHaveText("1 of 2");
  await expect(page.locator(".fs-rays")).not.toHaveAttribute("hidden");
  await expect.poll(() => page.evaluate(() =>
    document.querySelector("#create")!.getBoundingClientRect().x - document.querySelector(".fs-ring")!.getBoundingClientRect().x)).toBeCloseTo(2, 0);
  expect(await page.evaluate(() => window.tour.tours.loud!.length)).toBe(2);
  await page.mouse.click(4, 300);
  await expect(page.locator(".fs-root")).toHaveCount(0);
});

test("closable: false on a step holds only for that step", async ({ page }) => {
  await page.evaluate(() => {
    window.tour = window.createTour({ steps: [{ title: "Welcome", content: "", closable: false }, { target: "#create", title: "Two", content: "" }] });
    window.tour.start();
  });
  await expect(title(page)).toHaveText("Welcome");
  await expect(page.locator(".fs-close")).toHaveCount(0);
  await expect(page.locator(".fs-back")).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Two");
  await expect(page.locator(".fs-close")).toHaveCount(1);
  await page.locator(".fs-close").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(title(page)).toHaveText("Welcome");
  await expect(page.locator(".fs-close")).toHaveCount(0);
  await expect(page.locator(".fs-card")).toBeFocused();
  await page.locator(".fs-next").click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".fs-root")).toHaveCount(0);
});

test("resume: false keeps the place until the user starts the tour", async ({ page }) => {
  const open = () => page.evaluate(async () => {
    window.tour = window.createTour({
      remember: "later",
      resume: false,
      steps: [{ target: "#create", title: "One", content: "" }, { target: "#search", title: "Two", content: "" }, { target: "#late", title: "Three", content: "" }],
    });
    window.tour.autoStart();
    await new Promise((r) => setTimeout(r, 400));
  });
  await open();
  await expect(title(page)).toHaveText("One");
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Two");
  await page.reload();
  await page.waitForFunction(() => window.tour);
  await open();
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await page.evaluate(() => window.tour.start());
  await expect(title(page)).toHaveText("Two");
  // Closing keeps the place as well, finishing does not.
  await page.locator(".fs-close").click();
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await page.evaluate(() => window.tour.start());
  await expect(title(page)).toHaveText("Two");
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Three");
  await page.locator(".fs-next").click();
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await page.evaluate(() => window.tour.start());
  await expect(title(page)).toHaveText("One");
});

test("isFirst and isLast are right in a tour that branches", async ({ page }) => {
  await page.evaluate(() => {
    window.log = [];
    const place = () => `${window.tour.state.index} ${window.tour.state.isFirst} ${window.tour.state.isLast}`;
    window.tour = window.createTour({
      onStepChange: () => window.log.push(place()),
      steps: [
        { title: "Off", content: "", when: () => false },
        { title: "One", content: "", next: "c" },
        { title: "Two", content: "" },
        { id: "c", title: "Three", content: "", next: false },
        { title: "Four", content: "" },
      ],
    });
    window.tour.start();
  });
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Three");
  expect(await page.evaluate(() => window.log)).toEqual(["1 true false", "3 false true"]);
});

test("follows MUI's dark mark and a font of your own", async ({ page }) => {
  await page.evaluate(() => {
    document.documentElement.dataset.muiColorScheme = "dark";
    document.documentElement.style.setProperty("--fs-font", "Georgia, serif");
    window.tour = window.createTour({ steps: [{ title: "One", content: "" }] });
    window.tour.start();
  });
  await expect(page.locator(".fs-card")).toHaveCSS("background-color", "rgb(30, 32, 39)");
  await expect(page.locator(".fs-next")).toHaveCSS("font-family", "Georgia, serif");
});
