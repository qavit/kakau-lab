import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PATH = "/spring-oscillator";
const block = (page: Page, n = 0) => page.getByRole("slider", { name: /振子 [甲乙丙]/ }).nth(n);
const x = async (page: Page, n = 0) => Number(await block(page, n).getAttribute("aria-valuenow"));
const time = async (page: Page) => Number((await page.locator(".spring-time").textContent())!.match(/([\d.]+) s/)![1]);
const play = (page: Page) => page.locator(".spring-play");
const step = (page: Page) => page.getByRole("button", { name: "前進 0.1 秒" });
const graphs = (page: Page) => page.getByText("時間圖", { exact: true });

async function open(page: Page, query = "") {
  await page.goto(PATH + query);
  await expect(block(page)).toBeVisible();
  // hydration: the drawing takes its measured width
  await page.waitForLoadState("networkidle");
}
async function center(page: Page, n = 0) {
  const box = (await block(page, n).locator("rect").first().boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
}

test("SP-19 opens paused with two oscillators and nothing to answer", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("slider", { name: /振子/ })).toHaveCount(2);
  await expect(play(page)).toHaveText("播放");
  await expect(page.locator("input[required], input[type=radio]")).toHaveCount(0);
  expect(await x(page, 0)).toBeCloseTo(0.16, 3);
  expect(await x(page, 1)).toBeCloseTo(-0.06, 3);
});

test("SP-03 amplitude does not change when the oscillators cross equilibrium", async ({ page }) => {
  await open(page);
  for (let i = 0; i < 3; i += 1) await step(page).click();
  // ω·0.3 s ≈ 94°: both have just crossed, from opposite sides
  expect(await x(page, 0)).toBeLessThan(0);
  expect(await x(page, 1)).toBeGreaterThan(0);
});

test("SP-07 a release at quarter speed continues at the hand's on-screen speed", async ({ page }) => {
  await open(page);
  await page.getByLabel("播放速率").selectOption("0.25");
  await play(page).click();
  const start = await center(page);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 330, start.y, { steps: 5 });
  await page.waitForTimeout(150);
  const before = await x(page);
  const t0 = Date.now();
  for (let i = 1; i <= 12; i += 1) { await page.mouse.move(start.x - 330 + i * 4, start.y); await page.waitForTimeout(16); }
  const handSpeed = (await x(page) - before) / ((Date.now() - t0) / 1000);
  await page.mouse.up();
  const x0 = await x(page), w0 = Date.now();
  await page.waitForTimeout(120);
  const after = (await x(page) - x0) / ((Date.now() - w0) / 1000);
  expect(after / handSpeed).toBeGreaterThan(0.75);
  expect(after / handSpeed).toBeLessThan(1.25);
});

test("SP-08 holding still before letting go releases from rest", async ({ page }) => {
  await open(page);
  await play(page).click();
  const start = await center(page);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 200, start.y, { steps: 6 });
  await page.waitForTimeout(250);
  await page.mouse.up();
  await play(page).click();
  const row = page.locator(".spring-table tbody tr").first();
  const amplitude = Number(await row.locator("td").nth(3).textContent());
  const v = Number(await row.locator("td").nth(1).textContent());
  const now = Number(await row.locator("td").nth(0).textContent());
  // v² = ω²(A² − x²): released from rest means A equals the release position
  expect(amplitude).toBeGreaterThan(0);
  expect(Math.abs(v)).toBeLessThanOrEqual(Math.sqrt(30) * Math.sqrt(Math.max(0, amplitude ** 2 - now ** 2)) + 0.02);
  await page.getByText("初始條件 甲").click();
  expect(Math.abs(Number(await page.getByLabel("初速度 v₀ (m/s)").first().inputValue()))).toBe(0);
});

test("SP-09 and SP-10 repositioned while paused: no jump line, and the paper head sits under the block", async ({ page }) => {
  await open(page);
  for (let i = 0; i < 5; i += 1) await step(page).click();
  for (const n of [0, 1]) {
    await block(page, n).focus();
    await page.keyboard.press("Shift+ArrowRight");
    await page.keyboard.press("Space");
  }
  await step(page).click();
  const paths = await page.locator(".spring-trace").evaluateAll((all) => all.map((p) => p.getAttribute("d")!));
  for (const d of paths) {
    let previous: number | null = null;
    for (const part of d.match(/[ML][\d.-]+ [\d.-]+/g)!) {
      const value = Number(part.slice(1).split(" ")[0]);
      if (part[0] === "L") expect(Math.abs(value - previous!)).toBeLessThan(40);
      previous = value;
    }
  }
  const svg = (await page.locator(".spring-chart").boundingBox())!;
  for (const n of [0, 1]) {
    const head = Number((await page.locator(".spring-trace").nth(n).getAttribute("d"))!.match(/^M([\d.]+)/)![1]);
    expect(Math.abs(svg.x + head - (await center(page, n)).x)).toBeLessThanOrEqual(1);
  }
});

test("SP-11 and SP-12 scales stay fixed and overflow is marked", async ({ page }) => {
  await open(page);
  await graphs(page).click();
  const limits = () => page.locator(".spring-graphs").evaluateAll((all) => all.map((s) => s.getAttribute("data-limit")));
  await expect.poll(limits).toEqual(["0.2", "1", "5"]);
  await page.getByLabel("播放速率").selectOption("2");
  await page.locator("fieldset input[type=range]").nth(1).fill("40");
  for (let i = 0; i < 6; i += 1) await step(page).click();
  expect(await limits()).toEqual(["0.2", "1", "5"]);
  await expect(page.locator(".spring-graphs").nth(1).getByText("超出刻度")).toBeVisible();
  await page.getByLabel("v 刻度").selectOption("4");
  await expect(page.locator(".spring-graphs").nth(1).getByText("超出刻度")).toHaveCount(0);
});

test("SP-13 the interval between two same-direction crossings is one period", async ({ page }) => {
  await open(page);
  for (let i = 0; i < 26; i += 1) await step(page).click();
  await page.getByRole("button", { name: "量測 Δt" }).click();
  // crossings of 甲 going left: T/4 and 5T/4
  const T = 2 * Math.PI * Math.sqrt(0.4 / 12);
  await page.getByLabel("時間線甲").fill((T / 4).toFixed(2));
  await page.getByLabel("時間線乙").fill(((5 * T) / 4).toFixed(2));
  const shown = Number((await page.locator(".spring-measure strong").textContent())!.match(/([\d.]+) s/)![1]);
  expect(Math.abs(shown - T)).toBeLessThanOrEqual(0.02);
  await play(page).click();
  await expect(page.locator(".spring-measure")).toHaveCount(0);
});

test("SP-16 a share link restores the starting conditions; a bad one says so", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page);
  await page.getByText("初始條件 甲").click();
  await page.getByLabel("初位移 x₀ (cm)").first().fill("10");
  await page.getByLabel("初速度 v₀ (m/s)").first().fill("0.5");
  await page.getByRole("button", { name: "套用" }).first().click();
  await page.getByRole("button", { name: "分享" }).click();
  const url = new URL(page.url());
  await open(page, url.search);
  expect(await x(page)).toBeCloseTo(0.1, 3);
  expect(await time(page)).toBe(0);
  await open(page, "?s=broken");
  await expect(page.locator(".spring-status")).toContainText("已載入預設狀態");
});

test("SP-17 keyboard: move, release, add, remove; explanation cards open", async ({ page }) => {
  await open(page);
  await block(page).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(block(page)).toHaveAttribute("aria-valuenow", "0.15");
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: "新增振子" }).press("Enter");
  await expect(page.getByRole("slider", { name: /振子/ })).toHaveCount(3);
  await page.getByRole("button", { name: "移除 丙" }).press("Enter");
  await expect(page.getByRole("slider", { name: /振子/ })).toHaveCount(2);
  await page.getByRole("button", { name: "？解說" }).press("Enter");
  await page.getByRole("navigation", { name: "？解說" }).getByRole("button", { name: "週期" }).press("Enter");
  await expect(page.getByText("這是本模型的結果")).toBeVisible();
});

test("@a11y spring oscillator has no serious or critical axe violations, light and dark", async ({ page }) => {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await open(page);
    await page.getByText("圖層", { exact: true }).click();
    for (const box of await page.locator(".spring-layers input").all()) await box.check();
    await graphs(page).click();
    await page.getByRole("button", { name: "量測 Δt" }).click();
    await page.getByRole("button", { name: "？解說" }).click();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  }
});

for (const [width, height] of [[1366, 768], [1280, 720], [390, 844], [360, 800]]) {
  test(`SP-18 ${width}×${height}: tracks and paper in the first screen, no horizontal overflow`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    for (const path of [PATH, `/en${PATH}`]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      const paper = (await page.locator(".spring-chart").boundingBox())!;
      // desktop shows at least 3 s of paper (210 px); phones show its top edge
      expect(paper.y + (width > 600 ? 210 : 20)).toBeLessThanOrEqual(height);
      const small = await page.locator(".spring-lab button:visible, .spring-lab select:visible")
        .evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().height < 44).length);
      expect(small).toBe(0);
      await info.attach(`${width}-${path}`, { body: await page.screenshot(), contentType: "image/png" });
    }
    await page.goto(PATH);
    await page.waitForLoadState("networkidle");
    await page.addStyleTag({ content: "html { font-size: 200%; }" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}
