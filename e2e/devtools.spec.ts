import { expect, test } from "@playwright/test";
import type { mountDevtools, selectorFor } from "../src/devtools.ts";

declare global {
  interface Window { pressed: number; mountDevtools: typeof mountDevtools; selectorFor: typeof selectorFor; unmount: () => void }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.tour);
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", `<p id="gone" style="display:none">x</p>`);
    window.tour = window.createTour({
      steps: [
        { target: "#create", title: "Works", content: "" },
        { target: "#gone", title: "Is hidden", content: "", wait: 50 },
        { target: "#never", title: "Is missing", content: "", wait: 50 },
        { target: "[", title: "Is broken", content: "", wait: 50 },
        { target: "#create", title: "Is off", content: "", when: () => false },
        { route: "/elsewhere", target: "#create", title: "Is away", content: "" },
      ],
      tours: { second: [{ id: "only", target: "#late", title: "", content: "" }] },
    });
    window.unmount = window.mountDevtools(window.tour);
  });
});

test("lists the steps with their state and jumps to them", async ({ page }) => {
  await page.getByRole("button", { name: "followspot", exact: true }).last().click();
  const rows = page.locator("[data-followspot-devtools] li");
  await expect(rows).toHaveText(["Works", "Is hiddenhidden", "Is missingnot found", "Is brokennot found", "Is offleft out", "Is awayother page"]);
  await rows.first().click();
  await expect(page.locator("#fs-title")).toHaveText("Works");
  await expect(rows.first().locator("button")).toHaveClass("on");
  await rows.nth(3).click();
  await expect(page.locator("#fs-title").last()).toHaveText("Is broken");
  // The panel has to stay usable over the dark of the tour.
  await page.getByLabel("Tour", { exact: true }).selectOption("second");
  await expect(rows).toHaveText(["only"]);
  await rows.first().click();
  await expect.poll(() => page.evaluate(() => window.tour.state.tour)).toBe("second");
  await page.getByLabel("Speed").fill("0.5");
  expect(await page.evaluate(() => window.tour.speed)).toBe(0.5);
  await page.getByLabel("Speed").fill("1");
  await page.getByRole("button", { name: "Close tour" }).click();
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await page.evaluate(() => window.unmount());
  await expect(page.locator("[data-followspot-devtools]")).toHaveCount(0);
});

test("picks an element without pressing it", async ({ page }) => {
  await page.evaluate(() => {
    window.pressed = 0;
    document.querySelector("#create")!.addEventListener("click", () => window.pressed++);
  });
  await page.getByRole("button", { name: "followspot", exact: true }).last().click();
  await page.getByRole("button", { name: "Pick an element" }).click();
  await page.locator("#create").hover();
  await expect(page.locator("[data-followspot-devtools] .mark span")).toHaveText("#create");
  await page.locator("#create").click();
  await expect(page.getByLabel("Step", { exact: true })).toHaveValue(/target: "#create"/);
  expect(await page.evaluate(() => window.pressed)).toBe(0);
  await page.locator("#create").click();
  expect(await page.evaluate(() => window.pressed)).toBe(1);
  await page.getByRole("button", { name: "Pick an element" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Pick an element" })).toBeVisible();
});

test("finds a selector for every element that leads back to it", async ({ page }) => {
  const got = await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", `<div id=":r1:"><input name="a&quot;b"><i></i><i id="x.y"></i></div><b id="item-48213"></b><b data-tour="t1"></b>`);
    const wrong = [...document.body.querySelectorAll("*")].filter((n) => {
      const all = document.querySelectorAll(window.selectorFor(n).selector);
      return all.length !== 1 || all[0] !== n;
    });
    const of = (s: string) => window.selectorFor(document.querySelector(s)!);
    return { wrong: wrong.length, made: of("#item-48213").selector.includes("48213"), named: of("[data-tour]"), dotted: of("#x\\.y").selector };
  });
  expect(got).toEqual({ wrong: 0, made: false, named: { selector: `[data-tour="t1"]`, firm: true }, dotted: "#x\\.y" });
});

for (const [name, port, rows] of [
  ["React", 5302, ["Inbox", "Working hoursother page"]],
  ["Vue", 5303, ["Inbox", "Working hoursother page"]],
] as const) {
  test(`finds the tours of the ${name} provider by itself`, async ({ page }) => {
    await page.goto(`http://localhost:${port}/?devtools`);
    await page.getByRole("button", { name: "followspot", exact: true }).click();
    await expect(page.getByLabel("Tour", { exact: true }).locator("option")).toHaveCount(2);
    await expect(page.locator("[data-followspot-devtools] li")).toHaveText([...rows]);
    await page.locator("[data-followspot-devtools] li button").nth(1).click();
    await expect(page).toHaveURL(`http://localhost:${port}/settings`);
    await expect(page.locator(".fs-card")).toContainText("Working hours");
    await expect(page.locator("[data-followspot-devtools] li").nth(1)).toHaveText("Working hours");
  });
}
