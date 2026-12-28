import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("the site tours itself", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:5401/");
  await page.locator("#start").click();
  for (const id of ["#word", "#go", "#fader-3", "#cue-19", "#gels", "#install"]) {
    await expect.poll(() => page.evaluate((s) => {
      const a = document.querySelector(s)!.getBoundingClientRect();
      const b = document.querySelector(".fs-ring")!.getBoundingClientRect();
      return Math.max(Math.abs(a.x - 8 - b.x), Math.abs(a.y - 8 - b.y));
    }, id)).toBeLessThan(1);
    if (id === "#fader-3") {
      await page.locator("#fader-3 input").fill("12");
      await expect(page.locator("#fader-3 output")).toHaveText("12");
    }
    if (id === "#gels") await page.getByRole("button", { name: "Moss green" }).click();
    await page.locator(".fs-next").click();
  }
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await expect(page.locator("#play")).toHaveCSS("background-color", "rgb(31, 143, 95)");

  await page.getByRole("button", { name: "Mash Next and Back" }).click();
  await expect(page.locator("#fs-title")).toHaveText("Then a tall fader", { timeout: 6000 });
  await page.waitForTimeout(600);
  await expect(page.locator("#fs-title")).toHaveText("Then a tall fader");
  await expect(page.locator(".fs-pane")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("the light on the headline moves by itself, follows the mouse and makes way for a tour", async ({ page }) => {
  await page.goto("http://localhost:5401/");
  await expect(page.locator("h1")).toHaveAttribute("style", /at -?[\d.]+px/);
  const at = () => page.evaluate(() => {
    const title = document.querySelector("h1")!;
    const [, x] = /at (-?[\d.]+)px/.exec(title.style.backgroundImage)!;
    return +x! + title.getBoundingClientRect().x;
  });
  const word = await page.locator("#word").evaluate((e) => { const b = e.getBoundingClientRect(); return b.x + b.width / 2; });
  const first = await at();
  await expect.poll(async () => Math.abs((await at()) - first)).toBeGreaterThan(100);
  await page.mouse.move(900, 200);
  await page.mouse.move(1000, 220);
  await expect.poll(async () => Math.abs((await at()) - 1000)).toBeLessThan(12);
  await expect(page.locator(".hand")).toHaveCSS("opacity", "0");
  await page.locator("#start").click();
  await expect.poll(async () => Math.abs((await at()) - word)).toBeLessThan(12);
});

test("the show plays itself, and the user can take it and give it back", async ({ page }) => {
  // The hand moves by frames, and WebKit on the GitHub machines draws few of them.
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:5401/");
  await page.locator("#play").click();
  await expect(page.locator(".usher")).toContainText("Playing by itself");
  await expect(page.locator("#fader-2 output")).toHaveText("100", { timeout: 40_000 });
  await expect(page.locator("#fs-title").last()).toHaveText("It types");
  await page.mouse.move(300, 300);
  await page.mouse.move(500, 400, { steps: 8 });
  await expect(page.locator(".usher")).toContainText("You have it now");
  await page.getByRole("button", { name: "Let it play on" }).click();
  await expect(page.locator(".usher")).toContainText("Playing by itself");
  await expect(page.locator("#cue-new")).toContainText("Everyone on stage", { timeout: 40_000 });
  await expect(page.locator(".stage span")).toHaveText("Cue 6. Everyone on stage", { timeout: 40_000 });
  await expect(page.locator("#play")).toHaveCSS("background-color", "rgb(232, 69, 127)", { timeout: 40_000 });
  await expect(page.locator(".fs-root")).toHaveCount(0, { timeout: 40_000 });
  await expect(page.locator(".usher")).toBeHidden();
  expect(errors).toEqual([]);
});

test("the checklist and the hints on the site work", async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:5401/");
  await page.getByRole("button", { name: "Split the light" }).click();
  await page.locator(".fs-next").click();
  await expect(page.locator(".fs-ring")).toHaveCount(4);
  await page.locator(".fs-next").click();
  await expect(page.locator(".fs-ring")).toHaveCount(1);
  await page.locator(".fs-next").click();
  await expect(page.locator(".fs-list small")).toHaveText("1 of 4");

  await page.getByRole("button", { name: "Follow the pointer" }).click();
  await expect(page.locator("#fs-title")).toHaveText("Your turn");
  await page.locator("#go").click();
  await expect(page.locator("#fs-title").last()).toHaveText("There it is");
  await page.locator(".fs-next").click();
  await expect(page.locator(".fs-list small")).toHaveText("2 of 4");

  await page.getByRole("button", { name: "Answer a question" }).click();
  await page.getByRole("button", { name: "Lighting desk" }).click();
  await expect(page.locator("#fs-title").last()).toHaveText("All yours");
  await page.locator(".fs-back").click();
  await page.getByRole("button", { name: "Front row" }).click();
  await expect(page.locator("#fs-title").last()).toHaveText("Best view in the house");
  await page.locator(".fs-next").click();
  await expect(page.locator(".fs-list small")).toHaveText("3 of 4");

  await page.getByRole("button", { name: "Take the tour into a dialog" }).click();
  await page.locator(".fs-next").click();
  await expect(page.locator("#fs-title").last()).toHaveText("Still with you");
  await expect(page.locator("#notes")).toBeVisible();
  await page.locator(".fs-next").click();
  await expect(page.locator("#notes")).toBeHidden();
  await expect(page.locator(".fs-list small")).toHaveText("4 of 4");

  await expect(page.locator(".fs-root")).toHaveCount(0);
  await page.getByRole("button", { name: "Another one" }).click();
  await expect(page.locator("#fs-title")).toHaveText("Another one");
  await page.locator(".fs-next").click();
  await expect(page.locator(".fs-hint[aria-label='Another one']")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the motion picker on the site works", async ({ page }) => {
  await page.goto("http://localhost:5401/");
  await page.getByRole("button", { name: "snappy" }).click();
  await page.getByRole("button", { name: "beam" }).click();
  await page.getByRole("button", { name: "Run it" }).click();
  await expect(page.locator(".fs-rays i")).toHaveCount(1);
  for (const title of ["From here", "To here", "And here"]) {
    await expect(page.locator("#fs-title").last()).toHaveText(title);
    await page.locator(".fs-next").click();
  }
  await expect(page.locator(".fs-burst")).toHaveCount(1);
  await expect(page.locator(".fs-burst, .fs-root")).toHaveCount(0);
});

test("opening the dialog by hand moves the tour on, too", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:5401/");
  await page.getByRole("button", { name: "Take the tour into a dialog" }).click();
  await expect(page.locator("#fs-title")).toHaveText("This opens a dialog");
  await page.locator("#open-notes").click();
  await expect(page.locator("#fs-title").last()).toHaveText("Still with you");
  await expect(page.locator("#notes .fs-root")).toBeVisible();
  // Back closes the dialog, and the same way in still works.
  await page.locator(".fs-back").click();
  await expect(page.locator("#notes")).toBeHidden();
  await expect(page.locator("#fs-title").last()).toHaveText("This opens a dialog");
  await page.locator("#open-notes").click();
  await expect(page.locator("#fs-title").last()).toHaveText("Still with you");
  await page.locator(".fs-next").click();
  await expect(page.locator("#notes")).toBeHidden();
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await expect(page.locator(".fs-list small")).toHaveText("1 of 4");
  // Without a tour the button just opens the dialog.
  await page.locator("#open-notes").click();
  await expect(page.locator("#notes")).toBeVisible();
  await expect(page.locator(".fs-root")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the guide has every section, and its links lead somewhere", async ({ page }) => {
  await page.goto("http://localhost:5401/");
  await page.locator(".hero").getByRole("link", { name: "Guide" }).click();
  await expect(page).toHaveTitle("React product tour guide | followspot");
  await expect(page.locator("nav a")).toHaveCount(await page.locator("h2").count());
  await expect(page.locator("dt", { hasText: "advanceOn" })).toBeVisible();
  await expect(page.locator("pre.shiki").first()).toBeVisible();
  const broken = await page.locator('a[href^="#"]').evaluateAll((links) =>
    links.map((a) => a.getAttribute("href")!).filter((href) => !document.getElementById(href.slice(1))));
  expect(broken).toEqual([]);
  // Nothing sticks out sideways on a phone.
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

for (const name of ["Joyride", "Shepherd"]) {
  test(`the page about moving from ${name} is there`, async ({ page }) => {
    await page.goto("http://localhost:5401/docs/");
    const link = page.getByRole("link", { name }).first();
    const path = new URL((await link.getAttribute("href"))!).pathname;
    await page.goto(`http://localhost:5401${path}`);
    await expect(page).toHaveTitle(new RegExp(`^Moving from .*${name}`));
    await expect(page.locator("nav a")).toHaveCount(await page.locator("h2").count());
    await page.setViewportSize({ width: 360, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await page.getByRole("link", { name: "Guide", exact: true }).click();
    await expect(page).toHaveTitle("React product tour guide | followspot");
  });
}

test("links from the README and the other guides to the guide exist", async ({ page }) => {
  await page.goto("http://localhost:5401/docs/");
  const text = ["README.md", "docs/comparison.md", "docs/from-joyride.md", "docs/from-shepherd.md", "docs/nextjs.md", "docs/vue.md", "docs/svelte.md"].map((f) => readFileSync(f, "utf8")).join();
  const ids = [...text.matchAll(/\/docs\/#([\w-]+)/g)].map((m) => m[1]!);
  expect(ids.length).toBeGreaterThan(5);
  for (const id of ids) await expect(page.locator(`h2#${id}`)).toHaveCount(1);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the home page can be read", async ({ page }) => {
    await page.goto("http://localhost:5401/");
    await expect(page.locator("h1")).toHaveText("Product tours that play themselves");
    await expect(page.locator("h2")).toHaveCount(5);
    await expect(page.locator(".install code")).toHaveText("npm install followspot");
  });
});

test("the comparison fits on a phone", async ({ page }) => {
  await page.goto("http://localhost:5401/docs/comparison/");
  await expect(page.locator("table")).toHaveCount(2);
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test("search engines get what they need from every page", async ({ page, request }) => {
  const sitemap = await (await request.get("http://localhost:5401/sitemap.xml")).text();
  const all = [...sitemap.matchAll(/<loc>(.+?)<\/loc>/g)].map((m) => m[1]!);
  const pages = readdirSync("docs").map((f) => (f === "guide.md" ? "" : `${f.slice(0, -3)}/`));
  expect(all.map((url) => new URL(url).pathname).sort()).toEqual(["/", ...pages.map((path) => `/docs/${path}`)].sort());
  const titles = new Set<string>();
  await page.setViewportSize({ width: 360, height: 740 });
  for (const url of all) {
    await page.goto(`http://localhost:5401${new URL(url).pathname}`);
    const attr = (selector: string, name = "content") => page.locator(selector).getAttribute(name);
    titles.add(await page.title());
    expect((await page.title()).length, url).toBeLessThan(65);
    expect((await attr("meta[name=description]"))!.length, url).toBeLessThan(165);
    expect(await attr("link[rel=canonical]", "href")).toBe(url);
    expect(await attr("meta[property='og:url']")).toBe(url);
    await expect(page.locator("h1")).toHaveCount(1);
    for (const text of await page.locator("script[type='application/ld+json']").allTextContents()) JSON.parse(text);
    // The guides for each framework are one click away from everywhere.
    const links = await page.locator("a").evaluateAll((list) => list.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
    for (const path of ["nextjs/", "vue/", "svelte/", "comparison/"]) if (!url.endsWith(path)) expect(links, url).toContain(`/docs/${path}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBe(360);
  }
  expect(titles.size).toBe(all.length);
});

test("every address in llms.txt and the sitemap exists", async ({ request }) => {
  const read = async (path: string) => {
    const answer = await request.get(`http://localhost:5401/${path}`);
    expect(answer.ok()).toBe(true);
    return answer.text();
  };
  const own = [...`${await read("llms.txt")} ${await read("sitemap.xml")}`.matchAll(/https:\/\/followspot\.omeryahyadiri\.com\/([^)<\s]*)/g)].map((m) => m[1]!);
  expect(own.length).toBeGreaterThan(9);
  // An unknown address gets the home page from the preview server, so look at the text as well.
  const home = await read("");
  for (const path of new Set(own)) if (path) expect(await read(path), path).not.toBe(home);
  expect(await read("robots.txt")).toContain("sitemap.xml");
  const all = await read("llms-full.txt");
  for (const title of ["# Product tour guide", "# Product tours in Next.js", "# Product tours in Vue", "# Product tours in Svelte", "# Compared with other libraries", "# Moving from React Joyride", "# Moving from Shepherd.js"]) expect(all).toContain(title);
});
