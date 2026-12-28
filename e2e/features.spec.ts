import { expect, test, type Page } from "@playwright/test";
import type { Step, TourOptions } from "../src/tour.ts";

declare global {
  interface Window {
    log: string[];
  }
}

const title = (page: Page) => page.locator("#fs-title");
const log = (page: Page) => page.evaluate(() => window.log);
const settled = (page: Page, selector: string, pad = 8) =>
  expect.poll(() => page.evaluate(([s, p]) => {
    const a = document.querySelector(s as string)?.getBoundingClientRect();
    const b = document.querySelector(".fs-ring")?.getBoundingClientRect();
    const by = p as number;
    return a && b ? Math.max(Math.abs(a.x - by - b.x), Math.abs(a.y - by - b.y), Math.abs(a.right + by - b.right), Math.abs(a.bottom + by - b.bottom)) : 999;
  }, [selector, pad]), { timeout: 4000 }).toBeLessThan(1);

const three: Step[] = [
  { target: "#create", title: "One", content: "First" },
  { target: "#avatar", title: "Two", content: "Second" },
  { target: "#late", title: "Three", content: "Third" },
];

/** Starts a tour that logs its events. Functions cannot be sent to the page, see `page.evaluate` for those. */
const begin = (page: Page, options: Partial<TourOptions> = {}, at = 0) =>
  page.evaluate(([o, i]) => {
    window.log = [];
    window.tour = window.createTour({
      ...(o as TourOptions),
      onStepChange: (c) => window.log.push(`${c.previous}>${c.index}`),
      onEnd: (r) => window.log.push(`${r.reason} ${r.completed} ${r.index}`),
    });
    window.tour.start(null, i as number);
  }, [{ steps: three, ...options }, at] as const);

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.tour);
});

test("says how the tour ended", async ({ page }) => {
  const ways: [string, () => Promise<unknown>][] = [
    ["skip false 0", () => page.evaluate(() => window.tour.skip())],
    ["skip false 0", () => page.locator(".fs-back", { hasText: "Skip" }).click()],
    ["close false 0", () => page.evaluate(() => window.tour.end())],
    ["close false 0", () => page.getByRole("button", { name: "Close" }).click()],
    ["escape false 0", () => page.keyboard.press("Escape")],
    ["outside false 0", () => page.mouse.click(5, 300)],
    ["done true 0", () => page.locator(".fs-next", { hasText: "Done" }).click()],
  ];
  for (const [result, act] of ways) {
    await begin(page, result.startsWith("done") ? { steps: three.slice(0, 1) } : { outside: "close" });
    await settled(page, "#create");
    await act();
    await expect(page.locator(".fs-root")).toHaveCount(0);
    expect(await log(page)).toEqual(["-1>0", result]);
  }
});

test("a double click on Back does not skip the tour", async ({ page }) => {
  await begin(page, {}, 1);
  await settled(page, "#avatar");
  await page.waitForTimeout(500);
  await page.locator(".fs-back").dblclick();
  await expect(title(page).last()).toHaveText("One");
  await page.waitForTimeout(300);
  expect(await log(page)).toEqual(["-1>1", "1>0"]);
});

test("closable: false leaves only the code to end it", async ({ page }) => {
  await begin(page, { closable: false, outside: "close" });
  await settled(page, "#create");
  await expect(page.locator(".fs-close")).toHaveCount(0);
  await expect(page.locator(".fs-back")).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.mouse.click(5, 300);
  await page.waitForTimeout(200);
  expect(await log(page)).toEqual(["-1>0"]);
  await page.evaluate(() => window.tour.skip());
  await expect(page.locator(".fs-root")).toHaveCount(0);
});

test("a click on the dark can move on, and the keyboard can be left out", async ({ page }) => {
  await begin(page, { outside: "next", keyboard: false });
  await settled(page, "#create");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(100);
  await expect(title(page)).toHaveText("One");
  await page.mouse.click(5, 300);
  await settled(page, "#avatar");
  expect(await log(page)).toEqual(["-1>0", "0>1"]);
});

test("advanceOn waits for the user to do it", async ({ page }) => {
  const steps = [{ ...three[0]!, advanceOn: "click" }, three[1]!, { ...three[2]!, target: "#nope", wait: 100, advanceOn: "click" }];
  await begin(page, { steps });
  await settled(page, "#create");
  await expect(page.locator(".fs-next")).toBeHidden();
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(100);
  await expect(title(page)).toHaveText("One");
  await page.locator("#create").click();
  await settled(page, "#avatar");
  await expect(page.locator(".fs-next")).toBeVisible();
  await expect(page.locator(".fs-next")).toBeFocused();
  // Going back arms it again, and only once.
  await page.locator(".fs-back").click();
  await settled(page, "#create");
  await page.locator("#create").click();
  await settled(page, "#avatar");
  expect(await log(page)).toEqual(["-1>0", "0>1", "1>0", "0>1"]);
  // Without a target there is nothing to click, so the button comes back.
  await page.locator(".fs-next").click();
  await expect(title(page).last()).toHaveText("Three");
  await expect(page.locator(".fs-next")).toBeVisible();
});

test("advanceOn on a link lets the app navigate", async ({ page }) => {
  await page.evaluate(() => {
    window.log = [];
    document.querySelector(".cards")!.insertAdjacentHTML("beforebegin", `<a id="link" href="/reports">Reports</a>`);
    document.querySelector<HTMLElement>("#link")!.onclick = (e) => {
      e.preventDefault();
      setTimeout(() => history.pushState(null, "", "/reports"), 200);
    };
    window.tour = window.createTour({
      navigate: (r) => window.log.push(r),
      steps: [
        { target: "#link", route: "/", title: "One", content: "", advanceOn: "click" },
        { target: "#late", route: "/reports", title: "Two", content: "" },
      ],
    });
    window.tour.start();
  });
  await settled(page, "#link");
  await page.locator("#link").click();
  await page.waitForTimeout(100);
  await expect(title(page)).toHaveText("One");
  await settled(page, "#late");
  await expect(title(page).last()).toHaveText("Two");
  expect(await log(page)).toEqual([]);
});

test("before opens what the step needs and after puts it back", async ({ page }) => {
  await page.evaluate(() => {
    window.log = [];
    const menu = Object.assign(document.createElement("p"), { id: "menu", textContent: "Menu" });
    window.tour = window.createTour({
      steps: [
        { target: "#create", title: "One", content: "", after: () => window.log.push("after 1") },
        {
          target: "#menu", title: "Two", content: "",
          before: async () => {
            window.log.push("before 2");
            await new Promise((r) => setTimeout(r, 200));
            document.querySelector(".cards")!.before(menu);
            window.log.push("open");
          },
          after: () => {
            menu.remove();
            window.log.push("after 2");
          },
        },
        { target: "#late", title: "Three", content: "", before: () => { throw new Error("broken"); } },
      ],
    });
    window.tour.start();
  });
  await settled(page, "#create");
  await page.locator(".fs-next").click();
  await expect(page.locator(".fs-next")).toHaveAttribute("aria-busy", "true");
  await settled(page, "#menu");
  // A step whose `before` throws is still shown.
  await page.locator(".fs-next").click();
  await settled(page, "#late");
  expect(await log(page)).toEqual(["after 1", "before 2", "open", "after 2"]);
  // Leaving while `before` is still busy undoes it once it is through.
  await page.evaluate(() => {
    window.log = [];
    window.tour.goTo(1);
    window.tour.end();
  });
  await expect.poll(() => log(page)).toEqual(["before 2", "open", "after 2"]);
  await expect(page.locator("#menu")).toHaveCount(0);
});

test("optional steps are skipped both ways when their target is missing", async ({ page }) => {
  const gone = { target: "#nope", title: "Gone", content: "", optional: true, wait: 50 };
  await begin(page, { steps: [gone, three[0]!, gone, three[1]!, gone] });
  await settled(page, "#create");
  await page.locator(".fs-next").click();
  await settled(page, "#avatar");
  await page.locator(".fs-back").click();
  await settled(page, "#create");
  // Nothing before this one, so it stays.
  await page.locator(".fs-back").click();
  await page.waitForTimeout(300);
  await settled(page, "#create");
  await page.locator(".fs-next").click();
  await settled(page, "#avatar");
  await page.locator(".fs-next").click();
  await expect(page.locator(".fs-root")).toHaveCount(0);
  expect(await log(page)).toEqual(["-1>1", "1>3", "3>1", "1>3", "done true 3"]);
});

test("pressing Next again does not start the search for optional steps over", async ({ page }) => {
  const gone = Array.from({ length: 4 }, (_, i) => ({ target: `#nope-${i}`, title: "Gone", content: "", optional: true, wait: 300 * (i + 1) }));
  await begin(page, { steps: [three[0]!, ...gone, three[1]!] });
  await settled(page, "#create");
  // The waits end 1.2 seconds after the first press, and the presses go on for longer.
  await page.evaluate(() => {
    const timer = setInterval(() => (window.tour.state.index === 0 ? window.tour.next() : clearInterval(timer)), 200);
    setTimeout(() => clearInterval(timer), 4000);
  });
  await expect(title(page)).toHaveText("Two", { timeout: 3000 });
  await settled(page, "#avatar");
});

test("missing optional steps in a row share one wait, unless something happens in between", async ({ page }) => {
  const took = (withBefore: boolean) => page.evaluate((b) => new Promise<number>((done) => {
    const gone = Array.from({ length: 5 }, (_, i) => ({ target: `#nope-${i}`, title: "Gone", content: "", optional: true, wait: 400, ...(b && { before: () => {} }) }));
    let began = 0;
    const tour = window.createTour({
      steps: [{ target: "#create", title: "One", content: "" }, ...gone],
      onEnd: () => done(performance.now() - began),
    });
    tour.start();
    setTimeout(() => { began = performance.now(); tour.next(); }, 600);
  }), withBefore);
  const plain = await took(false);
  expect(plain).toBeGreaterThan(390);
  expect(plain).toBeLessThan(1200);
  await expect(page.locator(".fs-root")).toHaveCount(0);
  // A step that opens something itself gets its full time.
  expect(await took(true)).toBeGreaterThan(1990);
});

test("Back still works while optional steps are looked for", async ({ page }) => {
  await begin(page, { steps: [three[0]!, three[1]!, { target: "#nope", title: "Gone", content: "", optional: true, wait: 3000 }, three[0]!] }, 0);
  await settled(page, "#create");
  await page.locator(".fs-next").click();
  await settled(page, "#avatar");
  await page.locator(".fs-next").click();
  await page.locator(".fs-back").click();
  await settled(page, "#create");
  await expect(title(page)).toHaveText("One");
});

test("interactive: false blocks the lit element", async ({ page }) => {
  await begin(page, { steps: [{ ...three[0]!, interactive: false }, three[1]!] });
  await settled(page, "#create");
  const hit = (s: string) => page.evaluate((sel) => {
    const b = document.querySelector(sel)!.getBoundingClientRect();
    return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)!.className;
  }, s);
  expect(await hit("#create")).toBe("fs-ring");
  await page.locator(".fs-next").click();
  await settled(page, "#avatar");
  expect(await hit("#avatar")).toBe("avatar");
});

test("takes elements, functions and refs, and shapes the light", async ({ page }) => {
  await page.evaluate(() => {
    const late = document.querySelector("#late")!;
    window.tour = window.createTour({
      padding: 2,
      steps: [
        { target: late, title: "One", content: "", padding: 20, radius: 3, side: "bottom", align: "start" },
        { target: () => document.querySelector("#create"), title: "Two", content: "" },
        { target: { current: late }, title: "Three", content: "", padding: 0, side: "bottom", align: "end" },
      ],
    });
    window.tour.start();
  });
  const edge = (side: "left" | "right") => page.evaluate((s) => {
    const [a, b] = [".fs-card", ".fs-ring"].map((q) => document.querySelector(q)!.getBoundingClientRect());
    // The card never goes closer than 16px to the edge of the window.
    return Math.abs(a![s] - Math.max(16, Math.min(innerWidth - 16, b![s])));
  }, side);
  await settled(page, "#late", 20);
  await expect(page.locator(".fs-ring")).toHaveCSS("border-top-left-radius", "3px");
  if (page.viewportSize()!.width > 800) await expect.poll(() => edge("left")).toBeLessThan(1);
  await page.evaluate(() => window.tour.next());
  await settled(page, "#create", 2);
  await page.evaluate(() => window.tour.next());
  await settled(page, "#late", 0);
  if (page.viewportSize()!.width > 800) await expect.poll(() => edge("right")).toBeLessThan(1);
});

for (const dir of ["ltr", "rtl"]) {
  test(`scrolls sideways through a snapping row, ${dir}`, async ({ page }) => {
    await page.evaluate((d) => {
      const items = Array.from({ length: 12 }, (_, i) => `<div id="card-${i}" style="flex:0 0 180px;height:80px;scroll-snap-align:start">${i}</div>`).join("");
      document.querySelector(".cards")!.insertAdjacentHTML("beforebegin",
        `<div id="row" dir="${d}" style="display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;max-width:500px">${items}</div>`);
      window.tour = window.createTour({
        steps: [
          { target: "#card-0", title: "One", content: "" },
          { target: "#card-7", title: "Two", content: "" },
        ],
      });
      window.tour.start();
    }, dir);
    await settled(page, "#card-0");
    const jumps = await page.evaluate(async () => {
      const row = document.querySelector("#row")!;
      window.tour.next();
      const out: number[] = [];
      let last = row.scrollLeft;
      for (let i = 0; i < 90; i++) {
        await new Promise(requestAnimationFrame);
        out.push(Math.abs(row.scrollLeft - last));
        last = row.scrollLeft;
      }
      return { max: Math.max(...out), total: Math.abs(last) };
    });
    expect(jumps.total).toBeGreaterThan(900);
    expect(jumps.max).toBeLessThan(jumps.total / 3);
    await settled(page, "#card-7");
    const end = await page.evaluate(() => {
      const [row, card] = ["#row", "#card-7"].map((s) => document.querySelector<HTMLElement>(s)!);
      const [a, b] = [row!.getBoundingClientRect(), card!.getBoundingClientRect()];
      return { inside: b.left >= a.left - 1 && b.right <= a.right + 1, snap: getComputedStyle(row!).scrollSnapType, own: row!.style.scrollSnapType };
    });
    expect(end).toEqual({ inside: true, snap: "x mandatory", own: "x mandatory" });
  });
}

test("does not reveal sideways overflow the page hides", async ({ page }) => {
  await page.evaluate(() => {
    document.body.style.overflowX = "hidden";
    document.querySelector(".cards")!.insertAdjacentHTML("beforebegin", `<p id="far" style="position:absolute;left:calc(100vw + 40px);width:200px">Far</p>`);
  });
  await begin(page, { steps: [{ target: "#far", title: "One", content: "" }] });
  await expect(title(page)).toHaveText("One");
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => scrollX)).toBe(0);
});

test("Tab stays between the card and the lit element", async ({ page }) => {
  await begin(page);
  await settled(page, "#create");
  const names: string[] = [];
  for (let i = 0; i < 5; i++) {
    names.push(await page.evaluate(() => document.activeElement!.id || document.activeElement!.className));
    await page.keyboard.press("Tab");
  }
  expect(names).toEqual(["fs-next", "fs-close", "create", "fs-back", "fs-next"]);
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  expect(await page.evaluate(() => document.activeElement!.className)).toBe("fs-back");
});

test("long tours count in text, and labels can be changed", async ({ page }) => {
  await begin(page, { steps: Array.from({ length: 12 }, () => three[0]!) });
  await expect(page.locator(".fs-count")).toHaveText("1 of 12");
  await page.evaluate(() => {
    window.tour.destroy();
    window.tour = window.createTour({
      progress: "text",
      labels: { progress: (n, all) => `${n}/${all}`, skip: "Atla", close: "Kapat" },
      steps: [{ title: "One", content: "" }, { title: "Two", content: "" }],
    });
    window.tour.start();
  });
  await expect(page.locator(".fs-count")).toHaveText("1/2");
  await expect(page.locator(".fs-back")).toHaveText("Atla");
  await expect(page.getByRole("button", { name: "Kapat" })).toBeVisible();
});
