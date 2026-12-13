import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const BASE = process.env.BASE_PATH ?? "";
const url = (path: string) => `${BASE}${path}`;

test("a recruiter can move from the landing page into a recorded game", async ({ page }) => {
  await page.goto(url("/en/"));
  await expect(page.getByRole("heading", { level: 1, name: "Not just who wins. Why each turn went wrong." })).toBeVisible();
  await page.getByRole("link", { name: "Watch a game" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Recorded games" })).toBeVisible();

  await page.locator('main a[href*="/replays/"]').first().click();
  await expect(page.getByText("No LangChain analytics available for this recording.")).toBeVisible();
  const replay = page.getByRole("slider");
  await expect(replay).toHaveValue("0");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(replay).toHaveValue("1");
  await page.getByRole("link", { name: "View a game with LangChain analytics" }).click();
  await expect(page.getByRole("heading", { name: "Time by call type" })).toBeVisible();
  await expect(page.getByText("76 of 76 calls timed")).toBeVisible();
});

test("the analytics example keeps the replay language", async ({ page }) => {
  for (const [locale, label] of [
    ["es", "Ver una partida con análisis de LangChain"],
    ["ko", "LangChain 분석이 있는 경기 보기"],
  ]) {
    await page.goto(url(`/${locale}/replays/perfect-memory-30-seed1/`));
    await page.getByRole("link", { name: label }).click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/replays/gpt-oss-20b-30-seed1-langchain/?$`));
    await expect(page.getByText("584,25 s", { exact: true }).or(page.getByText("584.25초", { exact: true }))).toBeVisible();
  }
});

test("a local replay accepts only its matching analytics without uploading files", async ({ page }) => {
  await page.goto(url("/en/games/"));
  const section = page.getByRole("region", { name: "Open a local recording" });
  const replay = readFileSync(new URL("../../replays/gpt-oss-20b-30-seed1.json", import.meta.url));
  const hash = createHash("sha256").update(replay).digest("hex");
  await section.getByLabel("Replay JSON").setInputFiles({
    name: "replay.json", mimeType: "application/json", buffer: replay,
  });
  await expect(section.getByText("No LangChain analytics available for this recording.")).toBeVisible();
  const analytics = {
    version: 1, source: "scripted-demo", replaySha256: hash,
    events: [
      { kind: "model", name: "model", durationMs: 42, status: "ok" },
      { kind: "tool", name: "flip", durationMs: 3, status: "error" },
    ],
  };
  await section.getByLabel("LangChain analytics JSON").setInputFiles({
    name: "analytics.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(analytics)),
  });
  await expect(section.getByText("Scripted demonstration — not a real AI model.")).toBeVisible();
  await expect(section.getByText("1 of 1 calls timed")).toHaveCount(2);
  await expect(section.getByText("42 ms", { exact: true }).first()).toBeVisible();
  await section.getByText("Show call timeline").click();
  const timeline = section.locator("details ol");
  await expect(timeline.locator("li")).toHaveCount(2);
  await expect(timeline.locator("li").first()).toContainText("Model call");
  await expect(timeline.locator("li").first()).toContainText("Completed");
  await expect(timeline.locator("li").nth(1)).toContainText("Flip tool");
  await expect(timeline.locator("li").nth(1)).toContainText("Error");
  await expect(timeline.locator("li").nth(1)).toContainText("3 ms");
  analytics.replaySha256 = "0".repeat(64);
  await section.getByLabel("LangChain analytics JSON").setInputFiles({
    name: "wrong.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(analytics)),
  });
  await expect(section.getByRole("alert")).toContainText("does not match");
});

test("the recorded LangChain game opens with its analytics", async ({ page }) => {
  await page.goto(url("/en/games/"));
  await page.getByRole("link", { name: /gpt-oss:20b.*33 turns/ }).click();
  await expect(page.getByText("Turn 0 of 33")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Time by call type" })).toBeVisible();
  await expect(page.getByText("584.25 s", { exact: true })).toBeVisible();
  await expect(page.getByText("73 of 73 calls timed")).toBeVisible();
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
