import { expect, test, type Page } from "@playwright/test";
import type { TourOptions } from "../src/tour.ts";

const title = (page: Page) => page.locator("#fs-title").last();
const log = (page: Page) => page.evaluate(() => window.log);
const settled = (page: Page, selector: string) =>
  expect.poll(() => page.evaluate((s) => {
    const a = document.querySelector(s)?.getBoundingClientRect();
    const b = document.querySelector(".fs-ring")?.getBoundingClientRect();
    return a && b ? Math.max(Math.abs(a.x - 8 - b.x), Math.abs(a.y - 8 - b.y)) : 999;
  }, selector), { timeout: 4000 }).toBeLessThan(1);

const tours: TourOptions["tours"] = {
  welcome: [
    { target: "#create", title: "W1", content: "" },
    { target: "#avatar", title: "W2", content: "" },
    { target: "#late", title: "W3", content: "" },
  ],
  invite: [
    { target: "#late", title: "I1", content: "" },
    { target: "#create", title: "I2", content: "" },
  ],
};

const make = (page: Page) =>
  page.evaluate((o) => {
    window.log = [];
    window.tour = window.createTour({
      ...(o as TourOptions),
      onStepChange: (c) => window.log.push(`${c.tour} ${c.previous}>${c.index}`),
      onEnd: (r) => window.log.push(`${r.tour} ${r.reason} ${r.index}`),
    });
  }, { tours, remember: true });

const open = async (page: Page, url = "/") => {
  await page.goto(url);
  await page.waitForFunction(() => window.tour);
};
test.beforeEach(({ page }) => open(page));

test("another tour takes the light over without a break", async ({ page }) => {
  await make(page);
  await page.evaluate(() => window.tour.start());
  await settled(page, "#create");
  await page.evaluate(() => window.tour.goTo(1));
  await settled(page, "#avatar");
  await expect(page.locator(".fs-dots i")).toHaveCount(3);
  const first = await page.evaluate(async () => {
    const x = () => document.querySelector(".fs-ring")!.getBoundingClientRect().x;
    const before = x();
    window.tour.start(null, 0, "invite");
    await new Promise(requestAnimationFrame);
    return Math.abs(x() - before);
  });
  expect(first).toBeLessThan(40);
  await settled(page, "#late");
  await expect(title(page)).toHaveText("I1");
  await expect(page.locator(".fs-dots i")).toHaveCount(2);
  expect(await log(page)).toEqual(["welcome -1>0", "welcome 0>1", "welcome close 1", "invite -1>0"]);
});

test("one tour can follow the other from onEnd", async ({ page }) => {
  await page.evaluate((t) => {
    window.tour = window.createTour({
      tours: t as TourOptions["tours"],
      onEnd: (r) => r.tour === "welcome" && window.tour.start(null, 0, "invite"),
    });
    window.tour.start(null, 2);
  }, tours);
  await settled(page, "#late");
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("I1");
  await settled(page, "#late");
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.tour.state)).toMatchObject({ active: true, tour: "invite", index: 0, seen: { welcome: "done" } });
  await expect(page.locator(".fs-card")).toHaveCSS("opacity", "1");
});

test("a reload goes on with the open step, and a seen tour stays away", async ({ page }) => {
  await make(page);
  await page.evaluate(() => window.tour.autoStart());
  await settled(page, "#create");
  await page.locator(".fs-next").click();
  await settled(page, "#avatar");

  await open(page);
  await make(page);
  await page.evaluate(() => window.tour.autoStart());
  await settled(page, "#avatar");
  await expect(title(page)).toHaveText("W2");
  await page.keyboard.press("Escape");
  await expect(page.locator(".fs-root")).toHaveCount(0);

  await open(page);
  await make(page);
  await page.evaluate(() => window.tour.autoStart());
  await page.waitForTimeout(500);
  await expect(page.locator(".fs-root")).toHaveCount(0);
  expect(await page.evaluate(() => window.tour.state.seen)).toEqual({ welcome: "escape" });
  // Other tours are not affected, and forgetting brings it back.
  await page.evaluate(() => window.tour.forget("welcome"));
  await page.evaluate(() => window.tour.autoStart());
  await settled(page, "#create");
});

test("runs across full page loads", async ({ page }) => {
  const steps = [
    { route: "/", target: "#create", title: "One", content: "" },
    { route: "/reports", target: "#late", title: "Two", content: "" },
  ];
  const boot = () => page.evaluate((s) => {
    window.tour = window.createTour({ steps: s, remember: "mpa", navigate: (r) => location.assign(r) });
    window.tour.resume();
  }, steps);
  await boot();
  await page.evaluate(() => window.tour.start());
  await settled(page, "#create");
  await page.locator(".fs-next").click();
  await page.waitForURL("**/reports");
  await page.waitForFunction(() => window.tour);
  await boot();
  await settled(page, "#late");
  await expect(title(page)).toHaveText("Two");
  // On a page the step does not belong to, the tour waits for the user to come back.
  await open(page, "/other");
  await boot();
  await page.waitForTimeout(500);
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await page.evaluate(() => history.pushState(null, "", "/reports"));
  await settled(page, "#late");
});

test("autoStart waits for the page of the first step", async ({ page }) => {
  await page.evaluate(() => {
    window.log = [];
    window.tour = window.createTour({
      basePath: "/app",
      navigate: (r) => window.log.push(r),
      steps: [{ route: "/reports", target: "#late", title: "One", content: "" }],
    });
    window.tour.autoStart();
  });
  await page.waitForTimeout(500);
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await page.evaluate(() => history.pushState(null, "", "/app/reports"));
  await settled(page, "#late");
  expect(await log(page)).toEqual([]);
});

test("your own store can be async, and is left alone when it fails", async ({ page }) => {
  const run = (fail: boolean) => page.evaluate(async ([t, broken]) => {
    window.log = [];
    window.tour = window.createTour({
      tours: t as TourOptions["tours"],
      remember: {
        load: async () => {
          await new Promise((r) => setTimeout(r, 100));
          if (broken) throw new Error("offline");
          return { seen: { welcome: "done" as const } };
        },
        save: async (p) => void window.log.push(JSON.stringify(p)),
      },
    });
    window.tour.autoStart("welcome");
    window.tour.autoStart("invite");
  }, [tours, fail] as const);
  await run(true);
  await page.waitForTimeout(400);
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await page.evaluate(() => window.tour.start());
  await settled(page, "#create");
  await page.evaluate(() => window.tour.destroy());
  expect(await log(page)).toEqual([]);

  await run(false);
  await settled(page, "#late");
  await page.locator(".fs-back").click();
  await expect.poll(async () => JSON.parse((await log(page)).at(-1)!)).toEqual({ seen: { welcome: "done", invite: "skip" } });
});
