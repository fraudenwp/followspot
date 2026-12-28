import { expect, test, type Page } from "@playwright/test";

const title = (page: Page) => page.locator("#fs-title").last();
const zoom = (page: Page) => page.evaluate(() => new DOMMatrix(getComputedStyle(document.body).transform).a);
/** How far the middle of the light is from the middle of the target, as drawn. */
const off = (page: Page, selector: string) => page.evaluate((s) => {
  const [a, b] = [document.querySelector(s)!.getBoundingClientRect(), document.querySelector(".fs-ring")!.getBoundingClientRect()];
  return Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2);
}, selector);
/** Zoomed in, arrived, and with the light on the target. */
const filmed = async (page: Page, selector: string) => {
  await expect.poll(() => zoom(page)).toBeGreaterThan(1.1);
  await expect.poll(() => page.evaluate(() => document.body.style.willChange)).toBe("");
  await expect.poll(() => off(page, selector)).toBeLessThan(1);
};

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.tour);
});

test("the camera zooms in, flies on and leaves the page as it was", async ({ page }) => {
  const before = await page.evaluate(() => [document.body, document.documentElement, document.querySelector(".side")!].map((n) => n.getAttribute("style") || null));
  await page.evaluate(() => {
    window.tour = window.createTour({ camera: true, steps: [
      { target: "#create", title: "One", content: "" },
      { target: "#invite", title: "Two", content: "" },
      { target: "#create", title: "Three", content: "", camera: false },
    ] });
    window.tour.start();
  });
  await filmed(page, "#create");
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Two");
  await filmed(page, "#invite");
  // The zoomed page must not make a phone think that its screen got wider.
  expect(await page.evaluate(() => innerWidth - document.documentElement.clientWidth)).toBeLessThan(20);
  await page.locator(".fs-next").click();
  await expect.poll(() => zoom(page)).toBeLessThan(1.001);
  await expect.poll(() => off(page, "#create")).toBeLessThan(1);
  await page.locator(".fs-next").click();
  await expect(page.locator(".fs-root")).toHaveCount(0);
  expect(await page.evaluate(() => [document.body, document.documentElement, document.querySelector(".side")!].map((n) => n.getAttribute("style") || null))).toEqual(before);
});

test("fixed elements that turn up or change later stay in place", async ({ page }) => {
  await page.evaluate(() => {
    window.tour = window.createTour({ camera: true, steps: [{ target: "#invite", title: "One", content: "" }] });
    window.tour.start();
  });
  await filmed(page, "#invite");
  // The twin sits at the same place of the page, but is not fixed, so the browser moves it along by itself.
  const apart = (id: string) => page.evaluate((id) => {
    const [a, b] = [document.getElementById(id)!, document.getElementById(`${id}-twin`)!].map((n) => n.getBoundingClientRect());
    return Math.max(Math.abs(a!.left - b!.left), Math.abs(a!.top - b!.top), Math.abs(a!.right - b!.right), Math.abs(a!.bottom - b!.bottom));
  }, id);
  await page.evaluate(() => {
    document.body.style.position = "static";
    const add = (id: string, css: string, box: [number, number, number, number]) => {
      const node = Object.assign(document.createElement("div"), { id });
      node.style.cssText = `position:fixed;transition:all .3s;${css}`;
      const twin = Object.assign(document.createElement("div"), { id: `${id}-twin` });
      const [x, y, w, h] = box;
      twin.style.cssText = `position:absolute;left:${x + scrollX}px;top:${y + scrollY}px;width:${w}px;height:${h}px`;
      document.body.append(node, twin);
    };
    const [W, H] = [innerWidth, innerHeight];
    add("toast", "right:20px;bottom:20px;width:200px;height:50px", [W - 220, H - 70, 200, 50]);
    add("veil", "inset:0", [0, 0, W, H]);
    add("modal", "left:50%;top:50%;translate:-50% -50%;width:300px;height:200px", [W / 2 - 150, H / 2 - 100, 300, 200]);
    add("middle", "inset:0;margin:auto;width:100px;height:80px", [W / 2 - 50, H / 2 - 40, 100, 80]);
    add("tall", "left:0;top:0;width:50%;height:100%", [0, 0, W / 2, H]);
  });
  for (const id of ["toast", "veil", "modal", "middle", "tall"]) await expect.poll(() => apart(id), id).toBeLessThan(1);
  // The toast gets another line, and still hangs from the bottom.
  await page.evaluate(() => {
    const [toast, twin] = [document.getElementById("toast")!, document.getElementById("toast-twin")!];
    toast.style.height = "90px";
    twin.style.height = "90px";
    twin.style.top = `${parseFloat(twin.style.top) - 40}px`;
  });
  await expect.poll(() => apart("toast")).toBeLessThan(1);
  await page.keyboard.press("Escape");
  await expect(page.locator(".fs-root")).toHaveCount(0);
  expect(await page.evaluate(() => document.getElementById("toast")!.getAttribute("style"))).not.toContain("left");
  expect(await page.evaluate(() => {
    const r = document.getElementById("toast")!.getBoundingClientRect();
    return [innerWidth - r.right, innerHeight - r.bottom].map(Math.round);
  })).toEqual([20, 20]);
});

test("menus and native dialogs are lit on a page of real size", async ({ page }) => {
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", `<dialog id="ask"><p style="margin:60px">Sure? <button id="yes">Yes</button></p></dialog>`);
    window.tour = window.createTour({ camera: true, steps: [
      { target: "#create", title: "One", content: "" },
      { target: "#yes", title: "Two", content: "", before: () => document.querySelector<HTMLDialogElement>("#ask")!.showModal(), after: () => document.querySelector<HTMLDialogElement>("#ask")!.close() },
      { target: "#avatar", title: "Three", content: "" },
    ] });
    document.querySelector("#avatar")!.setAttribute("aria-haspopup", "menu");
    window.tour.start();
  });
  await filmed(page, "#create");
  // The light must not jump on the way from the page into the dialog.
  await page.evaluate(() => {
    const w = window as unknown as { jump: number };
    w.jump = 0;
    let was: DOMRect | undefined;
    const look = () => {
      const now = document.querySelector(".fs-ring")?.getBoundingClientRect();
      if (now?.width && was?.width) w.jump = Math.max(w.jump, Math.hypot(now.x - was.x, now.y - was.y));
      was = now;
      requestAnimationFrame(look);
    };
    look();
  });
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Two");
  await expect.poll(() => off(page, "#yes")).toBeLessThan(1);
  await expect.poll(() => zoom(page)).toBeLessThan(1.001);
  expect(await page.evaluate(() => (window as unknown as { jump: number }).jump)).toBeLessThan(260);
  await page.locator(".fs-next").click();
  await expect(title(page)).toHaveText("Three");
  await expect.poll(() => off(page, "#avatar")).toBeLessThan(1);
  expect(await zoom(page)).toBeLessThan(1.001);
});

test("play clicks and types through the tour", async ({ page }) => {
  await page.goto("/film.html");
  await page.waitForFunction(() => window.tour);
  await page.evaluate(() => { window.tour.speed = 2; });
  await page.locator("#play").click();
  await expect.poll(() => page.evaluate(() => window.tour.state.playing)).toBe(true);
  await expect(page.locator("#drawer")).toHaveClass(/open/, { timeout: 10_000 });
  await expect(page.locator("#to input")).toHaveValue("Lisbon", { timeout: 10_000 });
  await expect(page.locator("#fresh")).toContainText("Lisbon", { timeout: 15_000 });
  await expect(page.locator(".fs-root")).toHaveCount(0, { timeout: 20_000 });
  expect(await page.evaluate(() => [window.tour.state.seen.default, window.tour.state.playing])).toEqual(["done", false]);
});

test("the hand stays where it is while it presses", async ({ page }) => {
  await page.evaluate(() => window.tour.play());
  await page.waitForFunction(() => document.querySelector<SVGElement>(".fs-hand svg")?.style.transform);
  const shift = await page.evaluate(() => {
    const hand = document.querySelector(".fs-hand")!;
    hand.querySelectorAll<SVGElement>("svg, path").forEach((n) => { n.style.transition = "none"; });
    const tip = () => hand.querySelector("path")!.getBoundingClientRect();
    const up = tip();
    hand.classList.add("fs-down");
    const down = tip();
    return Math.hypot(up.left - down.left, up.top - down.top);
  });
  expect(shift).toBeLessThan(4);
});

test("the user takes over, and can hand it back", async ({ page, isMobile }) => {
  await page.goto("/film.html");
  await page.locator("#play").click();
  await expect.poll(() => page.evaluate(() => window.tour.state.index), { timeout: 10_000 }).toBe(1);
  if (isMobile) await page.locator(".fs-count").tap();
  else {
    await page.mouse.move(200, 200);
    await page.mouse.move(400, 300, { steps: 8 });
  }
  await expect.poll(() => page.evaluate(() => window.tour.state.playing)).toBe(false);
  await expect(page.locator(".fs-hand")).toHaveCount(0);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => [window.tour.state.active, window.tour.state.index])).toEqual([true, 1]);
  await page.evaluate(() => {
    document.querySelector<HTMLInputElement>("#to input")!.value = "";
    window.tour.play();
  });
  await expect.poll(() => page.evaluate(() => window.tour.state.index), { timeout: 10_000 }).toBe(2);
  await expect(page.locator("#to input")).toHaveValue("Lisbon");
});

test("the hand gives up when it does not know how to go on", async ({ page }) => {
  await page.evaluate(() => {
    window.tour = window.createTour({ steps: [
      { target: "#create", title: "One", content: "", require: () => "Not yet" },
      { target: "#avatar", title: "Two", content: "" },
    ] });
    window.tour.play();
  });
  await expect.poll(() => page.evaluate(() => window.tour.state.playing)).toBe(true);
  await expect.poll(() => page.evaluate(() => window.tour.state.playing), { timeout: 10_000 }).toBe(false);
  expect(await page.evaluate(() => window.tour.state.index)).toBe(0);
});

test("with reduced motion nothing zooms or plays by itself", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/film.html");
  await page.locator("#play").click();
  await expect(title(page)).toHaveText("One button");
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => [window.tour.state.playing, document.body.style.transform])).toEqual([false, ""]);
});

test("typing reaches a field that React controls", async ({ page }) => {
  await page.evaluate(async () => {
    const [{ default: React }, { default: DOM }] = await Promise.all(["/@id/react", "/@id/react-dom/client"].map((m) => import(m)));
    const Form = () => {
      const [city, set] = React.useState("");
      return React.createElement("form", { id: "form", style: { position: "fixed", top: 80, left: 300 } },
        React.createElement("input", { value: city, onChange: (e: { target: HTMLInputElement }) => set(e.target.value.toUpperCase()) }),
        React.createElement("output", null, city));
    };
    const host = document.body.appendChild(document.createElement("div"));
    DOM.createRoot(host).render(React.createElement(Form));
    window.tour = window.createTour({ steps: [
      { target: "#form", title: "One", content: "", act: { type: "Oslo" } },
      { target: "#create", title: "Two", content: "" },
    ] });
    window.tour.play();
  });
  await expect(page.locator("#form output")).toHaveText("OSLO", { timeout: 10_000 });
  await expect(title(page)).toHaveText("Two", { timeout: 10_000 });
});
