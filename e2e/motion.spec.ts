import { expect, test, type Page } from "@playwright/test";
import type { createTour } from "../src/tour.ts";

declare global {
  interface Window {
    tour: ReturnType<typeof createTour>;
    createTour: typeof createTour;
  }
}

/** Distance between the light and where it should be around the target. */
const gap = (page: Page, selector: string) =>
  page.evaluate((s) => {
    const a = document.querySelector(s)!.getBoundingClientRect();
    const b = document.querySelector(".fs-ring")!.getBoundingClientRect();
    return Math.max(Math.abs(a.x - 8 - b.x), Math.abs(a.y - 8 - b.y), Math.abs(a.right + 8 - b.right), Math.abs(a.bottom + 8 - b.bottom));
  }, selector);
const settled = (page: Page, selector: string) => expect.poll(() => gap(page, selector), { timeout: 4000 }).toBeLessThan(1);
const centre = (page: Page) =>
  page.evaluate(() => {
    const b = document.querySelector(".fs-ring")!.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });
const title = (page: Page) => page.locator("#fs-title");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.tour);
});

test("walks every step with the light on target and the card on screen", async ({ page, isMobile }) => {
  await page.locator("[data-lib=followspot]").click();
  // The sidebar is hidden on phones. That case is covered by the timeout test.
  const ids = ["#create", "#avatar", "#late", "#reports", "#row-17", "#invite"];
  for (const [i, id] of ids.entries()) {
    if (isMobile && id === "#reports") continue;
    await page.evaluate((n) => window.tour.goTo(n), i);
    await settled(page, id);
    await page.waitForTimeout(500);
    const fit = await page.evaluate((s) => {
      const t = document.querySelector(s)!.getBoundingClientRect();
      const c = document.querySelector(".fs-card")!.getBoundingClientRect();
      return {
        target: t.top >= 0 && t.bottom <= innerHeight,
        card: c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight,
        apart: c.left >= t.right || c.right <= t.left || c.top >= t.bottom || c.bottom <= t.top,
      };
    }, id);
    expect(fit, id).toEqual({ target: true, card: true, apart: true });
  }
});

test("closing gives focus back and leaves nothing behind", async ({ page }) => {
  await page.locator("[data-lib=followspot]").click();
  await settled(page, "#create");
  await expect(page.locator(".fs-next")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await expect(page.locator("[data-lib=followspot]")).toBeFocused();
});

test("the lit element stays clickable and the rest does not", async ({ page }) => {
  await page.evaluate(() => window.tour.start());
  await settled(page, "#create");
  const hit = await page.evaluate(() => {
    const at = (s: string) => {
      const b = document.querySelector(s)!.getBoundingClientRect();
      return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)!;
    };
    return { lit: at("#create").id, dark: !!at("h1").closest(".fs-root") };
  });
  expect(hit).toEqual({ lit: "create", dark: true });
});

test("changing direction mid-flight does not jump", async ({ page }) => {
  await page.evaluate(() => window.tour.start());
  await settled(page, "#create");
  const { before, after } = await page.evaluate(async () => {
    const frame = () => new Promise<number>(requestAnimationFrame);
    const x = () => {
      const b = document.querySelector(".fs-ring")!.getBoundingClientRect();
      return [b.x + b.width / 2, b.y + b.height / 2] as const;
    };
    window.tour.speed = 0.25;
    window.tour.goTo(2);
    for (let i = 0; i < 20; i++) await frame();
    const a = x(); await frame(); const b = x();
    window.tour.goTo(0);
    await frame(); const c = x();
    return { before: Math.hypot(b[0] - a[0], b[1] - a[1]), after: Math.hypot(c[0] - b[0], c[1] - b[1]) };
  });
  expect(before).toBeGreaterThan(0.5);
  expect(after).toBeLessThan(before * 3 + 4);
});

test("sticks to the target while the page scrolls", async ({ page }) => {
  await page.evaluate(() => window.tour.start());
  await page.evaluate(() => window.tour.goTo(2));
  await settled(page, "#late");
  await page.waitForTimeout(600);
  const worst = await page.evaluate(async () => {
    let max = 0;
    for (let i = 0; i < 12; i++) {
      scrollBy({ top: 6, behavior: "instant" });
      await new Promise(requestAnimationFrame);
      await new Promise((r) => setTimeout(r));
      const a = document.querySelector("#late")!.getBoundingClientRect();
      const b = document.querySelector(".fs-ring")!.getBoundingClientRect();
      max = Math.max(max, Math.abs(a.y - 8 - b.y));
    }
    return max;
  });
  expect(worst).toBeLessThan(1.5);
});

test("glides over a layout change instead of jumping", async ({ page }) => {
  await page.evaluate(() => window.tour.start());
  await page.evaluate(() => window.tour.goTo(2));
  await settled(page, "#late");
  await page.waitForTimeout(600);
  const start = await centre(page);
  const moved = await page.evaluate(async (y) => {
    const block = document.createElement("div");
    block.style.height = "150px";
    document.querySelector(".cards")!.before(block);
    await new Promise(requestAnimationFrame);
    await new Promise((r) => setTimeout(r));
    const b = document.querySelector(".fs-ring")!.getBoundingClientRect();
    return Math.abs(b.y + b.height / 2 - y);
  }, start.y);
  expect(moved).toBeLessThan(60);
  await settled(page, "#late");
});

test("finds a target again after a re-render replaces it", async ({ page }) => {
  await page.evaluate(() => window.tour.start());
  await page.evaluate(() => window.tour.goTo(2));
  await settled(page, "#late");
  await page.evaluate(() => {
    const old = document.querySelector("#late")!;
    old.replaceWith(old.cloneNode(true));
  });
  await page.waitForTimeout(200);
  await settled(page, "#late");
  await expect(title(page)).toHaveText("Catch delays early");
});

test("waits for a late target without moving the light", async ({ page }) => {
  await page.evaluate(() => {
    window.tour = window.createTour({
      steps: [
        { target: "#create", title: "One", content: "First" },
        { target: "#lazy", title: "Two", content: "Second" },
      ],
    });
    window.tour.start();
  });
  await settled(page, "#create");
  await page.locator(".fs-next").click();
  await page.waitForTimeout(400);
  await expect(title(page)).toHaveText("One");
  await expect(page.locator(".fs-next")).toHaveAttribute("aria-busy", "true");
  expect(await gap(page, "#create")).toBeLessThan(1);
  await page.evaluate(() => document.querySelector(".cards")!.insertAdjacentHTML("beforebegin", `<p id="lazy">Loaded</p>`));
  await expect(title(page)).toHaveText("Two");
  await settled(page, "#lazy");
  await expect(page.locator(".fs-next")).toHaveAttribute("aria-busy", "false");
});

test("a late first target keeps the light on the trigger", async ({ page }) => {
  await page.evaluate(() => {
    window.tour = window.createTour({ steps: [{ target: "#lazy", title: "One", content: "First" }] });
    window.tour.start(document.querySelector("#create")!);
  });
  await page.waitForTimeout(400);
  expect(await gap(page, "#create")).toBeLessThan(1);
  await expect(page.locator(".fs-card")).toHaveCSS("opacity", "0");
  await page.evaluate(() => document.querySelector(".cards")!.insertAdjacentHTML("beforebegin", `<p id="lazy">Loaded</p>`));
  await settled(page, "#lazy");
  await expect(title(page)).toHaveText("One");
});

test("shows a centred card when the target never comes", async ({ page }) => {
  await page.evaluate(() => {
    window.tour = window.createTour({ wait: 300, steps: [{ target: "#nope", title: "One", content: "First" }] });
    window.tour.start();
  });
  await expect(title(page)).toHaveText("One");
  await page.waitForTimeout(900);
  const off = await page.evaluate(() => {
    const c = document.querySelector(".fs-card")!.getBoundingClientRect();
    return Math.hypot(c.x + c.width / 2 - innerWidth / 2, c.y + c.height / 2 - innerHeight / 2);
  });
  expect(off).toBeLessThan(2);
});

test("reduced motion moves the light at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => window.tour.start());
  await settled(page, "#create");
  const left = await page.evaluate(async () => {
    window.tour.next();
    await new Promise(requestAnimationFrame);
    await new Promise((r) => setTimeout(r));
    return document.querySelector("#avatar")!.getBoundingClientRect().x - 8 - document.querySelector(".fs-ring")!.getBoundingClientRect().x;
  });
  expect(Math.abs(left)).toBeLessThan(1);
});
