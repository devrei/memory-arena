import { expect, test } from "@playwright/test";

const BASE = process.env.BASE_PATH ?? "";
const url = (path: string) => `${BASE}${path}`;

test("a recruiter can move from the landing page into a recorded game", async ({ page }) => {
  await page.goto(url("/en/"));
  await expect(page.getByRole("heading", { level: 1, name: "Not just who wins. Why each turn went wrong." })).toBeVisible();
  await page.getByRole("link", { name: "Watch a game" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Recorded games" })).toBeVisible();

  await page.locator('main a[href*="/replays/"]').first().click();
  const replay = page.getByRole("slider");
  await expect(replay).toHaveValue("0");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(replay).toHaveValue("1");
});

test("the static build keeps assets and navigation inside the Pages base path", async ({ page }) => {
  await page.goto(url("/en/how/"));
  await expect(page.getByRole("heading", { level: 1, name: "How it works" })).toBeVisible();
  const paths = await page.locator("a[href], img[src]").evaluateAll((elements) =>
    elements.map((element) => element.getAttribute("href") ?? element.getAttribute("src")).filter(Boolean),
  );
  if (BASE) {
    for (const path of paths.filter((value) => value?.startsWith("/"))) expect(path).toMatch(new RegExp(`^${BASE}(?:/|$)`));
  }
});
