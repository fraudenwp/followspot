import { expect, test, type Page } from "@playwright/test";
import type { Anchor, TourOptions } from "../src/tour.ts";

declare global {
  interface Window { ends: unknown[]; on: boolean }
}

const card = (title: string, more: Partial<Anchor> = {}) => ({ target: "#create", title, content: "Text.", ...more });
const title = (page: Page) => page.locator("#fs-title");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.tour);
  await page.evaluate(() => {
    window.ends = [];
    window.on = false;
  });
});

/** Functions cannot be sent to the page, so `when` and `next` come as text there. */
const begin = (page: Page, steps: unknown[], options: Partial<TourOptions> = {}) =>
  page.evaluate(([list, more]) => {
    const steps = (list as Record<string, unknown>[]).map((s) => ({
      ...s,
      ...(s.whenOn !== undefined && { when: () => window.on === s.whenOn }),
      ...(s.nextIfOn !== undefined && { next: () => (window.on ? s.nextIfOn : undefined) }),
    }));
    window.tour = window.createTour({ steps: steps as never, onEnd: (e) => window.ends.push(e), ...(more as TourOptions) });
    window.tour.start();
  }, [steps, options] as const);

test("steps that do not apply are left out, both ways", async ({ page }) => {
  await begin(page, [card("One"), { ...card("Two"), whenOn: true }, card("Three"), { ...card("Four"), whenOn: true }], { progress: "text" });
  await expect(title(page)).toHaveText("One");
  await expect(page.locator(".fs-count")).toHaveText("1 of 2");
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Three");
  await expect(page.locator(".fs-count")).toHaveText("2 of 2");
  await expect(page.locator(".fs-next")).toHaveText("Done");
  await page.locator(".fs-back").click();
  await expect(title(page)).toHaveText("One");
  await page.evaluate(() => (window.on = true));
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Two");
  await page.evaluate(() => (window.on = false));
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Three");
  await page.locator(".fs-next").click();
  expect(await page.evaluate(() => window.ends)).toEqual([{ tour: "default", completed: true, index: 2, reason: "done" }]);
});

test("a tour with no step that applies ends quietly", async ({ page }) => {
  await begin(page, [{ ...card("One"), whenOn: true }, { ...card("Two"), whenOn: true, next: 0 }]);
  await expect(page.locator(".fs-root")).toHaveCount(0);
  expect(await page.evaluate(() => window.ends)).toMatchObject([{ completed: false, index: -1 }]);
});

test("choices branch the tour, and Back returns to the question", async ({ page }) => {
  await begin(page, [
    card("Who are you?", { choices: [{ label: "Designer", to: "design" }, { label: "Developer", to: "dev" }, { label: "Just looking" }] }),
    card("Look around", { next: "end" }),
    card("Colours", { id: "design", next: "end" }),
    card("Code", { id: "dev" }),
    card("More code"),
    card("The end", { id: "end" }),
    card("Never shown"),
  ]);
  await expect(title(page)).toHaveText("Who are you?");
  await expect(page.locator(".fs-next")).toBeHidden();
  await expect(page.locator(".fs-count")).toHaveText("");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(150);
  await expect(title(page)).toHaveText("Who are you?");
  const pick = async (label: string, path: string[]) => {
    await page.getByRole("button", { name: label }).click();
    for (const [i, text] of path.entries()) {
      await expect(title(page)).toHaveText(text);
      if (i < path.length - 1) await page.locator(".fs-next").click();
    }
    for (const text of path.slice(0, -1).reverse()) {
      await page.locator(".fs-back").click();
      await expect(title(page)).toHaveText(text);
    }
    await page.locator(".fs-back").click();
    await expect(title(page)).toHaveText("Who are you?");
  };
  await pick("Developer", ["Code", "More code", "The end"]);
  await pick("Designer", ["Colours", "The end"]);
  await pick("Just looking", ["Look around", "The end"]);
});

test("next can be decided on the spot, and false finishes", async ({ page }) => {
  await begin(page, [{ ...card("One"), nextIfOn: "last" }, card("Two", { next: false }), card("Three", { id: "last" })]);
  await expect(title(page)).toHaveText("One");
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Two");
  await expect(page.locator(".fs-next")).toHaveText("Done");
  await page.locator(".fs-back").click();
  await expect(title(page)).toHaveText("One");
  await page.evaluate(() => (window.on = true));
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Three");
  await page.evaluate(() => window.tour.goTo("nope"));
  await page.evaluate(() => window.tour.start(null, "last"));
  await expect(title(page)).toHaveText("Three");
  await page.locator(".fs-next").click();
  expect(await page.evaluate(() => window.ends)).toMatchObject([{ completed: true, index: 2, reason: "done" }]);
});

test("plays by itself until the user takes over", async ({ page }) => {
  await page.mouse.move(2, 2);
  await begin(page, [card("One"), card("Two"), card("Three"), card("Four")], { autoPlay: 900 });
  await expect(title(page)).toHaveText("One");
  await expect(title(page)).toHaveText("Two", { timeout: 3000 });
  const played = () => page.evaluate(() => Number(getComputedStyle(document.querySelector(".fs-card")!).getPropertyValue("--fs-played")));
  await expect.poll(played).toBeGreaterThan(0.2);
  await page.keyboard.press("Shift");
  await page.waitForTimeout(1300);
  await expect(title(page)).toHaveText("Two");
  expect(await played()).toBe(0);
});

test("autoplay waits on the last step and while the mouse is on the card", async ({ page, isMobile }) => {
  await page.mouse.move(2, 2);
  await begin(page, [card("One"), card("Two")], { autoPlay: 2000 });
  if (!isMobile) {
    await expect(title(page)).toHaveText("One");
    // Not hover(), which waits until the spring is completely at rest.
    await page.waitForTimeout(600);
    const box = (await page.locator(".fs-body").boundingBox())!;
    await page.mouse.move(box.x + 20, box.y + 5);
    await page.waitForTimeout(2400);
    await expect(title(page)).toHaveText("One");
    await page.mouse.move(2, 2);
  }
  await expect(title(page)).toHaveText("Two");
  await page.waitForTimeout(2400);
  await expect(title(page)).toHaveText("Two");
});

test("a finger can swipe the card", async ({ page }) => {
  await begin(page, [card("One"), card("Two"), card("Three", { choices: [{ label: "Go on" }] }), card("Four")]);
  await expect(title(page)).toHaveText("One");
  const swipe = async (dx: number, type = "pointerup") => {
    await page.waitForTimeout(500);
    return page.evaluate(async ([dx, type]) => {
      const node = document.querySelector(".fs-body")!;
      const b = node.getBoundingClientRect();
      const left = () => document.querySelector(".fs-card")!.getBoundingClientRect().left;
      const from = left();
      const send = (type: string, x: number) =>
        node.dispatchEvent(new PointerEvent(type, { pointerId: 7, isPrimary: true, pointerType: "touch", bubbles: true, cancelable: true, clientX: x, clientY: b.y + 4 }));
      document.querySelector(".fs-card")!.setPointerCapture = () => {};
      send("pointerdown", b.x + 100);
      for (let i = 1; i <= 10; i++) {
        send("pointermove", b.x + 100 + ((dx as number) * i) / 10);
        await new Promise(requestAnimationFrame);
      }
      await new Promise(requestAnimationFrame);
      const moved = left() - from;
      send(type as string, b.x + 100 + (dx as number));
      return moved;
    }, [dx, type] as const);
  };
  expect(Math.abs(await swipe(120))).toBeLessThan(40);
  await page.waitForTimeout(300);
  await expect(title(page)).toHaveText("One");
  expect(await swipe(-120)).toBeCloseTo(-120, -1);
  await expect(title(page)).toHaveText("Two");
  await swipe(-120, "pointercancel");
  await page.waitForTimeout(300);
  await expect(title(page)).toHaveText("Two");
  await swipe(120);
  await expect(title(page)).toHaveText("One");
  await swipe(-120);
  await expect(title(page)).toHaveText("Two");
  await swipe(-120);
  await expect(title(page)).toHaveText("Three");
  await swipe(-120);
  await page.waitForTimeout(300);
  await expect(title(page)).toHaveText("Three");
});
