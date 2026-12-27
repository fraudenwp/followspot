import { expect, test, type Page } from "@playwright/test";

const title = (page: Page) => page.locator("#fs-title").last();
const ring = (page: Page, n = 0) => page.evaluate((i) => {
  const r = document.querySelectorAll(".fs-ring")[i]?.getBoundingClientRect() ?? new DOMRect();
  return [r.left, r.top, r.right, r.bottom].map(Math.round);
}, n);
/** Waits until a light has the given edges, give or take a pixel. */
const lit = (page: Page, edges: () => Promise<number[]>, n = 0) =>
  expect.poll(async () => {
    const [want, got] = [await edges(), await ring(page, n)];
    return Math.max(...want.map((v, i) => Math.abs(v - got[i]!)));
  }, { timeout: 4000 }).toBeLessThanOrEqual(1);
const around = (page: Page, selector: string) => () => page.evaluate((s) => {
  const r = document.querySelector(s)!.getBoundingClientRect();
  return [r.left - 8, r.top - 8, r.right + 8, r.bottom + 8];
}, selector);

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.tour);
});

for (const [kind, attrs] of [["with a role", `role="menu"`], ["that only aria-controls points at", ""]] as const) {
  test(`a menu ${kind} is lit and can be used`, async ({ page }) => {
    await page.evaluate((attrs) => {
      window.log = [];
      const button = document.querySelector<HTMLElement>("#create")!;
      button.setAttribute("aria-controls", "menu");
      button.onclick = () => {
        document.body.insertAdjacentHTML("beforeend", `<div id="menu" ${attrs} style="position:fixed;right:20px;top:240px;width:150px;height:90px;background:#fff"><button id="item">Item</button></div>`);
        button.ariaExpanded = "true";
        document.querySelector<HTMLElement>("#item")!.onclick = () => {
          window.log.push("item");
          document.querySelector("#menu")!.remove();
          button.ariaExpanded = "false";
        };
      };
      window.tour = window.createTour({ steps: [{ target: "#create", title: "One", content: "" }] });
      window.tour.start();
    }, attrs);
    await lit(page, around(page, "#create"));
    await page.locator("#create").click();
    await lit(page, around(page, "#menu"), 1);
    await page.locator("#item").click();
    expect(await page.evaluate(() => window.log)).toEqual(["item"]);
    // The light goes back into the first one.
    await expect(page.locator(".fs-ring")).toHaveCount(1);
    await expect(title(page)).toHaveText("One");
  });
}

test("a dialog that was open before the step stays in the dark", async ({ page }) => {
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", `<div role="dialog" style="position:fixed;left:20px;bottom:20px;width:100px;height:50px">Old</div>`);
    window.tour = window.createTour({ steps: [{ target: "#create", title: "One", content: "" }] });
    window.tour.start();
  });
  await lit(page, around(page, "#create"));
  await page.waitForTimeout(300);
  await expect(page.locator(".fs-ring")).toHaveCount(1);
});

test("advanceOn can wait for the right input", async ({ page }) => {
  await page.evaluate(() => {
    window.tour = window.createTour({ steps: [
      { target: "#search", title: "One", content: "", focus: true, advanceOn: { event: "input", when: (e) => (e.target as HTMLInputElement).value.length > 2 } },
      { target: "#create", title: "Two", content: "" },
    ] });
    window.tour.start();
  });
  await expect(page.locator("#search input")).toBeFocused();
  await page.keyboard.type("ab", { delay: 60 });
  await page.waitForTimeout(200);
  await expect(title(page)).toHaveText("One");
  await page.keyboard.type("c");
  await expect(title(page)).toHaveText("Two");
  await expect(page.locator(".fs-next")).toBeFocused();
});

test("a user who is writing in the target keeps the cursor", async ({ page }) => {
  await page.locator("#search input").focus();
  await page.evaluate(() => {
    window.tour = window.createTour({ steps: [{ target: "#search", title: "One", content: "" }, { target: "#create", title: "Two", content: "" }] });
    window.tour.start();
  });
  await lit(page, around(page, "#search"));
  await page.keyboard.type("izmir");
  await expect(page.locator("#search input")).toHaveValue("izmir");
  // Anywhere else the card takes it, as before.
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Two");
  // Safari does not focus a button on click, so there it is the card itself.
  expect(await page.evaluate(() => !!document.activeElement?.closest(".fs-card"))).toBe(true);
});

test("only the visible part of a wide target is lit, also while it scrolls", async ({ page }) => {
  await page.evaluate(() => {
    document.querySelector(".cards")!.insertAdjacentHTML("beforebegin",
      `<div id="box" style="width:260px;height:120px;overflow:auto"><div style="height:60px"></div><div id="wide" style="width:1500px;height:40px;background:#dde"></div><div style="height:400px"></div></div>`);
    window.tour = window.createTour({ steps: [{ target: "#wide", title: "One", content: "" }] });
    window.tour.start();
  });
  const part = () => page.evaluate(() => {
    const [a, b] = ["#wide", "#box"].map((s) => document.querySelector(s)!.getBoundingClientRect()) as [DOMRect, DOMRect];
    const [top, bottom] = [Math.max(a.top, b.top), Math.min(a.bottom, b.bottom)];
    return [b.left - 8, top - 8, b.right + 8, bottom + 8];
  });
  await lit(page, part);
  await page.evaluate(() => { document.querySelector("#box")!.scrollTop += 24; });
  await lit(page, part);
  // Out of the box means out of the light.
  await page.evaluate(() => { document.querySelector("#box")!.scrollTop = 300; });
  await expect.poll(() => page.evaluate(() => document.querySelector<HTMLElement>(".fs-ring")!.style.opacity)).toBe("0");
});

test("CSS zoom on the page does not move the light", async ({ page }) => {
  await page.evaluate(() => {
    document.body.style.zoom = "0.8";
    window.tour = window.createTour({ steps: [{ target: "#create", title: "One", content: "" }, { target: "#late", title: "Two", content: "" }] });
    window.tour.start();
  });
  await lit(page, around(page, "#create"));
  await page.locator(".fs-next").click();
  await lit(page, around(page, "#late"));
});

test("autoStart waits for steps that come later", async ({ page }) => {
  await page.evaluate(() => {
    const options: { tours?: Record<string, { target: string; title: string; content: string }[]> } = {};
    window.tour = window.createTour({ get tours() { return options.tours; } });
    window.tour.autoStart();
    setTimeout(() => { options.tours = { intro: [{ target: "#create", title: "Late", content: "" }] }; }, 500);
  });
  await expect(title(page)).toHaveText("Late");
  expect(await page.evaluate(() => window.tour.state.tour)).toBe("intro");
});

test("require holds the step and says why", async ({ page }) => {
  await page.evaluate(() => {
    window.log = [];
    window.tour = window.createTour({
      outside: "next",
      steps: [
        { target: "#search", title: "One", content: "", require: () => !!document.querySelector<HTMLInputElement>("#search input")!.value || "Type a city first" },
        { target: "#create", title: "Two", content: "" },
      ],
    });
    window.tour.start();
  });
  await lit(page, around(page, "#search"));
  const note = page.getByRole("alert");
  const before = await page.locator(".fs-card").evaluate((n) => n.getBoundingClientRect().height);
  await page.locator(".fs-next").click();
  await expect(note).toHaveText("Type a city first");
  await expect.poll(() => page.locator(".fs-card").evaluate((n) => n.getBoundingClientRect().height)).toBeGreaterThan(before + 15);
  await page.keyboard.press("ArrowRight");
  await page.mouse.click(5, 300);
  await page.evaluate(() => window.tour.next());
  await page.waitForTimeout(100);
  await expect(title(page)).toHaveText("One");
  await page.locator("#search input").fill("Izmir");
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Two");
  await expect(note).toHaveCount(0);
});

test("a click past the target shakes the card of a step that waits for it", async ({ page }) => {
  await page.evaluate(() => {
    window.tour = window.createTour({ steps: [{ target: "#create", title: "One", content: "", advanceOn: "click" }, { target: "#late", title: "Two", content: "" }] });
    window.tour.start();
  });
  await lit(page, around(page, "#create"));
  const shakes = () => page.locator(".fs-card").evaluate((n) => n.getAnimations().length);
  expect(await shakes()).toBe(0);
  await page.mouse.click(5, 300);
  expect(await shakes()).toBe(1);
  await expect(title(page)).toHaveText("One");
  // The app can do the same, with words, and move on when it is satisfied.
  await page.evaluate(() => window.tour.nudge("Almost"));
  await expect(page.getByRole("alert")).toHaveText("Almost");
  await page.evaluate(() => window.tour.next());
  await expect(title(page)).toHaveText("Two");
});
