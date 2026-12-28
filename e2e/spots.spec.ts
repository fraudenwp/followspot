import { expect, test, type Page } from "@playwright/test";

const title = (page: Page) => page.locator("#fs-title").last();
/** Distance between the nth light and its target. */
const settled = (page: Page, selector: string, nth = 0) =>
  expect.poll(() => page.evaluate(([s, n]) => {
    const a = document.querySelector(s as string)?.getBoundingClientRect();
    const b = document.querySelectorAll(".fs-ring")[n as number]?.getBoundingClientRect();
    return a && b ? Math.max(Math.abs(a.x - 8 - b.x), Math.abs(a.y - 8 - b.y), Math.abs(a.right + 8 - b.right)) : 999;
  }, [selector, nth]), { timeout: 4000 }).toBeLessThan(1);
const hit = (page: Page, selector: string) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)!;
    const b = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
  }, selector);

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.tour);
});

test("the light splits to reach more elements and closes up again", async ({ page }) => {
  await page.evaluate(() => {
    window.tour = window.createTour({
      steps: [
        { target: "#create", title: "One", content: "" },
        { target: "#late", also: ["#avatar", "#create", "#nope"], title: "Two", content: "" },
        { target: "#search", title: "Three", content: "" },
      ],
    });
    window.tour.start();
  });
  await settled(page, "#create");
  const born = await page.evaluate(async () => {
    // Slowly, or a single late frame already carries the lights apart.
    window.tour.speed = 0.2;
    window.tour.next();
    await new Promise(requestAnimationFrame);
    const rings = [...document.querySelectorAll<HTMLElement>(".fs-ring")];
    const [a, b] = rings.map((n) => n.getBoundingClientRect());
    window.tour.speed = 1;
    return { apart: Math.hypot(a!.x - b!.x, a!.y - b!.y), glow: rings.reduce((sum, n) => sum + Number(n.style.opacity), 0) };
  });
  expect(born.apart).toBeLessThan(60);
  // Three lights in one place are not three times as bright.
  expect(born.glow).toBeLessThan(2);
  await settled(page, "#late");
  await settled(page, "#avatar", 1);
  await settled(page, "#create", 2);
  await page.waitForTimeout(500);
  for (const id of ["#late", "#avatar", "#create"]) expect(await hit(page, id), id).toBe(true);
  expect(await hit(page, "h1")).toBe(false);
  await page.locator(".fs-next").click();
  await settled(page, "#search");
  await expect(page.locator(".fs-ring")).toHaveCount(1);
  expect(await hit(page, "#create")).toBe(false);
});

test("overlapping lights stay lit where they cross", async ({ page }) => {
  await page.evaluate(() => {
    window.tour = window.createTour({ steps: [{ target: "#late", also: ["#late strong"], title: "One", content: "" }] });
    window.tour.start();
  });
  await settled(page, "#late");
  await settled(page, "#late strong", 1);
  expect(await hit(page, "#late strong")).toBe(true);
});

test("overlapping lights share one outline", async ({ page }) => {
  await page.evaluate(() => {
    document.body.innerHTML = `<style>:root { --fs-accent: #f00 }</style>
      <div id="a" style="position: fixed; left: 40px; top: 40px; width: 120px; height: 80px"></div>
      <div id="b" style="position: fixed; left: 100px; top: 80px; width: 120px; height: 80px"></div>`;
    window.tour = window.createTour({ dim: false, steps: [{ target: "#a", also: ["#b"], title: "One", content: "" }] });
    window.tour.start();
  });
  await settled(page, "#a");
  await settled(page, "#b", 1);
  await page.waitForTimeout(500);
  const shot = (await page.screenshot({ scale: "css" })).toString("base64");
  const red = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [image.width, image.height];
    const pen = canvas.getContext("2d")!;
    pen.drawImage(image, 0, 0);
    /** Strongly red pixels in a box. */
    return [[92, 72, 76, 56], [28, 60, 8, 40], [224, 100, 8, 40]].map(([x, y, w, h]) => {
      const { data } = pen.getImageData(x!, y!, w!, h!);
      let n = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i]! > 200 && data[i + 1]! < 100) n++;
      return n;
    });
  }, shot);
  // Nothing where they cross, a line on the outside of each.
  expect(red[0]).toBe(0);
  expect(red[1]).toBeGreaterThan(40);
  expect(red[2]).toBeGreaterThan(40);
});

test("the pointer shows the click but does not make it", async ({ page }) => {
  await page.evaluate(() => {
    window.log = [];
    document.querySelector("#create")!.addEventListener("click", () => window.log.push("click"));
    window.tour = window.createTour({
      steps: [{ target: "#create", cursor: true, advanceOn: "click", title: "One", content: "" }, { target: "#avatar", title: "Two", content: "" }],
    });
    window.tour.start();
  });
  await settled(page, "#create");
  // The tip of the pointer comes to rest in the middle of the target.
  await expect.poll(() => page.evaluate(() => {
    const t = document.querySelector("#create")!.getBoundingClientRect();
    const c = document.querySelector(".fs-cursor svg")!.getBoundingClientRect();
    return Math.max(Math.abs(c.x + 2 - (t.x + t.width / 2)), Math.abs(c.y + 2 - (t.y + t.height / 2)));
  }), { timeout: 5000, intervals: [30] }).toBeLessThan(2);
  await page.waitForTimeout(1500);
  await expect(title(page)).toHaveText("One");
  expect(await page.evaluate(() => window.log)).toEqual([]);
  await page.locator("#create").click();
  await settled(page, "#avatar");
  await expect(page.locator(".fs-cursor")).toBeHidden();
});

test("a hint opens from its dot and is gone once read", async ({ page }) => {
  await page.evaluate(() => {
    window.tour = window.createTour({
      steps: [{ target: "#create", title: "Tour", content: "" }],
      hints: {
        late: { target: "#late", title: "Delays", content: "Look here first." },
        row: { target: "#row-17", title: "Rows", content: "" },
        gone: { target: "#nope", title: "Never", content: "" },
      },
    });
    window.tour.showHints();
  });
  const dot = page.getByRole("button", { name: "Delays" });
  await expect(dot).toBeVisible();
  // Row 17 is scrolled out of its list, so its dot must not float over the page.
  await expect(page.locator(".fs-hint")).toHaveCount(2);
  await expect(page.locator(".fs-hint[aria-label=Rows]")).toHaveClass(/off/);
  await expect.poll(() => page.evaluate(() => {
    const t = document.querySelector("#late")!.getBoundingClientRect();
    const d = document.querySelector(".fs-hint")!.getBoundingClientRect();
    return Math.hypot(d.x + d.width / 2 - t.right, d.y + d.height / 2 - t.top);
  })).toBeLessThan(1);
  await dot.click();
  await settled(page, "#late");
  await expect(title(page)).toHaveText("Delays");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await expect(page.locator(".fs-hint")).toHaveCount(1);
  await page.evaluate(() => document.querySelector("#row-17")!.scrollIntoView({ block: "center" }));
  await expect(page.locator(".fs-hint[aria-label=Rows]")).not.toHaveClass(/off/);
  await page.evaluate(() => window.tour.hideHints());
  await expect(page.locator(".fs-hint")).toHaveCount(0);
});

for (const kind of ["dialog", "popover"]) {
  test(`works inside a ${kind} and comes back out`, async ({ page }) => {
    await page.evaluate((k) => {
      document.body.insertAdjacentHTML("beforeend", k === "dialog"
        ? `<dialog id="box" style="margin:80px auto;padding:30px"><button id="inside">Inside</button></dialog>`
        : `<div popover id="box" style="margin:80px auto;padding:30px"><button id="inside">Inside</button></div>`);
      const box = document.querySelector<HTMLDialogElement>("#box")!;
      window.tour = window.createTour({
        steps: [
          { target: "#create", title: "One", content: "" },
          {
            target: "#inside", title: "Two", content: "In here.",
            before: () => (k === "dialog" ? box.showModal() : box.showPopover()),
            after: () => (k === "dialog" ? box.close() : box.hidePopover()),
          },
          { target: "#avatar", title: "Three", content: "" },
        ],
      });
      window.tour.start();
    }, kind);
    await settled(page, "#create");
    await page.locator(".fs-next").click();
    await settled(page, "#inside");
    expect(await hit(page, "#inside")).toBe(true);
    await page.waitForTimeout(500);
    // A real click on the card must reach it and leave the box open.
    await page.locator(".fs-body").click();
    await expect(page.locator("#inside")).toBeVisible();
    await page.locator(".fs-next").click();
    await settled(page, "#avatar");
    await expect(title(page)).toHaveText("Three");
    await expect(page.locator("#inside")).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(page.locator(".fs-root")).toHaveCount(0);
  });
}
