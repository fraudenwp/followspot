import { expect, test, type Page } from "@playwright/test";

const title = (page: Page) => page.locator("#fs-title").last();
const box = (page: Page, selector: string) => page.evaluate((s) => {
  const [host, inner] = s.split(" >>> ");
  const node = inner ? document.querySelector(host!)!.shadowRoot!.querySelector(inner) : document.querySelector(s);
  const r = node?.getBoundingClientRect() ?? new DOMRect();
  return [r.left, r.top, r.right, r.bottom];
}, selector);
/** Waits until the light is around the target with these distances: left, top, right, bottom. */
const lit = (page: Page, selector: string, pad = [8, 8, 8, 8]) =>
  expect.poll(async () => {
    const [want, got] = [await box(page, selector), await box(page, ".fs-ring")];
    return Math.max(...want.map((v, i) => Math.abs(v + (i < 2 ? -pad[i]! : pad[i]!) - got[i]!)));
  }, { timeout: 4000 }).toBeLessThan(1);

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.tour);
});

test("dim: false leaves the page bright and usable", async ({ page }) => {
  await page.evaluate(() => {
    window.log = [];
    document.querySelector<HTMLElement>("#avatar")!.onclick = () => window.log.push("avatar");
    window.tour = window.createTour({ outside: "close", steps: [
      { target: "#create", title: "One", content: "", dim: false },
      { target: "#late", title: "Two", content: "" },
    ] });
    window.tour.start();
  });
  await lit(page, "#create");
  const dark = () => page.evaluate(() => Number(document.querySelector<SVGElement>(".fs-dim path")!.style.opacity));
  expect(await dark()).toBe(0);
  await page.locator("#avatar").click();
  expect(await page.evaluate(() => window.log)).toEqual(["avatar"]);
  // The keys belong to the page as well.
  await page.locator("#search input").focus();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest(".fs-card"))).toBe(false);
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Two");
  await expect.poll(dark).toBeGreaterThan(0.98);
  await page.locator(".fs-back").click();
  await expect.poll(dark).toBeLessThan(0.02);
});

test("the card can go next to something else than the light", async ({ page }) => {
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", `<div id="dock" style="position:fixed;left:20px;top:60px;width:120px;height:40px"></div>`);
    window.tour = window.createTour({ steps: [
      { target: "#create", beside: "#dock", side: "bottom", title: "One", content: "" },
      { target: "#create", title: "Two", content: "" },
    ] });
    window.tour.start();
  });
  await lit(page, "#create");
  // 8 of padding around the element and 16 of space.
  await expect.poll(async () => Math.round((await box(page, ".fs-card"))[1]!)).toBe(60 + 40 + 24);
  await page.evaluate(() => { document.querySelector<HTMLElement>("#dock")!.style.top = "200px"; });
  await expect.poll(async () => Math.round((await box(page, ".fs-card"))[1]!)).toBe(200 + 40 + 24);
});

test("padding can differ per side", async ({ page }) => {
  await page.evaluate(() => {
    window.tour = window.createTour({ steps: [{ target: "#late", title: "One", content: "", padding: { top: 20, left: 0 } }] });
    window.tour.start();
  });
  await lit(page, "#late", [0, 20, 8, 8]);
});

test("a selector can reach into a shadow root", async ({ page }) => {
  await page.evaluate(() => {
    window.log = [];
    document.querySelector(".cards")!.insertAdjacentHTML("beforebegin", `<div id="host"></div>`);
    document.querySelector("#host")!.attachShadow({ mode: "open" }).innerHTML = `<label><input></label><button>In</button>`;
    window.tour = window.createTour({ steps: [
      { target: "#host >>> input", title: "One", content: "", focus: true, advanceOn: { event: "input", when: (e) => e.target.value === "ab" } },
      { target: "#host >>> button", title: "Two", content: "" },
    ] });
    window.tour.start();
  });
  await lit(page, "#host >>> input");
  await page.keyboard.type("a");
  // Moves the cursor in the field, not the tour.
  await page.keyboard.press("ArrowRight");
  await page.keyboard.type("b");
  await lit(page, "#host >>> button");
  await expect(title(page)).toHaveText("Two");
  await expect(page.locator(".fs-next")).toBeFocused();
});

test("the tour moves in with a dialog of a web component", async ({ page }) => {
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", `<div id="modal"><p id="text">Hello</p></div>`);
    const shadow = document.querySelector("#modal")!.attachShadow({ mode: "open" });
    shadow.innerHTML = `<dialog style="padding:40px"><slot></slot></dialog>`;
    shadow.querySelector("dialog")!.showModal();
    window.tour = window.createTour({ steps: [{ target: "#text", title: "One", content: "" }, { target: "#create", title: "Two", content: "" }] });
    window.tour.start();
  });
  await lit(page, "#text");
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Two");
});

test("onMissing tells when a target goes away during its step", async ({ page }) => {
  await page.evaluate(() => {
    window.log = [];
    window.tour = window.createTour({
      wait: 200,
      onMissing: ({ index, lost }) => window.log.push(`${index} ${lost}`),
      steps: [{ target: "#create", title: "One", content: "" }, { target: "#gone", title: "Two", content: "" }],
    });
    window.tour.start();
  });
  await lit(page, "#create");
  await page.evaluate(() => document.querySelector("#create")!.remove());
  await expect.poll(() => page.evaluate(() => window.log)).toEqual(["0 true"]);
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Two");
  expect(await page.evaluate(() => window.log)).toEqual(["0 true", "1 false"]);
});
