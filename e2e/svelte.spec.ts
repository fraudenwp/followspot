import { expect, test } from "@playwright/test";

const URL = "http://localhost:5304";

test("the Svelte layer shows live components and keeps its store up to date", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && errors.push(m.text()));
  await page.goto(URL);
  await page.locator("#start").click();
  await expect(page.locator("#fs-title")).toHaveText("Inbox");
  await expect(page.locator("#start")).toHaveText("Tour running");
  await page.locator(".fs-next").click();
  await expect(page.locator("#fs-title").last()).toHaveText("Working hours");
  await page.locator("#count").click();
  await expect(page.locator("#count")).toHaveText("Clicked 1");
  // A reload goes on with the open step.
  await page.reload();
  await expect(page.locator("#fs-title")).toHaveText("Working hours");
  await page.locator(".fs-next").click();
  await expect(page.locator("#result")).toHaveText("done");
  await expect(page.locator(".fs-root")).toHaveCount(0);
  await expect(page.locator("#start")).toHaveText("Take the tour");
  await page.locator("#where").click();
  await expect(page.locator(".fs-card")).toContainText("Your inbox");
  expect(errors).toEqual([]);
});

test("a component replaces the whole card in Svelte, and the devtools find the tour", async ({ page }) => {
  await page.goto(`${URL}/?card`);
  await page.locator("#start").click();
  await expect(page.locator(".fs-card h3")).toHaveText("Inbox");
  await expect(page.locator(".fs-next")).toHaveCount(0);
  await page.getByRole("button", { name: "Go on" }).click();
  await expect(page.locator(".fs-card p").last()).toHaveText("2 / 2");
  await expect(page.getByRole("button", { name: "Finish" })).toBeVisible();
  await page.getByRole("button", { name: "Enough" }).last().click();
  await expect(page.locator("#result")).toHaveText("skip");
  await page.goto(`${URL}/?devtools`);
  await page.getByRole("button", { name: "followspot", exact: true }).click();
  await expect(page.locator("[data-followspot-devtools] li")).toHaveText(["Inbox", "Working hours"]);
});
