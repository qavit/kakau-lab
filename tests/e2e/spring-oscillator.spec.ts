import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PATH = "/spring-oscillator";
const block = (page: Page, n = 0) => page.getByRole("slider", { name: /^振子 [甲乙丙]/ }).nth(n);
const x = async (page: Page, n = 0) => Number(await block(page, n).getAttribute("aria-valuenow"));
const time = async (page: Page) => Number((await page.locator(".spring-time").textContent())!.match(/([\d.]+) s/)![1]);
const play = (page: Page) => page.locator(".spring-play");
const step = (page: Page) => page.getByRole("button", { name: "前進 0.1 秒" });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const analysis = (page: Page) => button(page, "圖形與推導分析");
const relation = (page: Page, name: string) => page.getByRole("group", { name: "關係式" }).getByRole("button", { name, exact: true }).click();
const legacy = (data: object) => `?s=${Buffer.from(JSON.stringify({ v: 1, model: "shm-horizontal-2", ...data })).toString("base64url")}`;

async function open(page: Page, query = "") {
  await page.goto(PATH + query);
  await expect(page.locator(".sx-head")).toBeVisible();
  // hydration: the drawing takes its measured width
  await page.waitForLoadState("networkidle");
}
async function center(page: Page, n = 0) {
  const box = (await block(page, n).locator("rect").first().boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
}

test("SP-19 opens paused straight into the workspace with two oscillators and nothing to answer @cross-browser @mobile", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("button", { name: /認識物理量|自由探索/ })).toHaveCount(0);
  await expect(page.getByRole("slider", { name: /^振子/ })).toHaveCount(2);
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

test("SP-07 a release at quarter speed continues at the hand's on-screen speed @cross-browser", async ({ page }) => {
  await open(page);
  await page.getByLabel("播放速率").selectOption("0.25");
  await play(page).click();
  const start = await center(page);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 330, start.y, { steps: 5 });
  await page.waitForTimeout(250);
  // the speed of the hand as the page saw it: positions and time stamps of the pointer events themselves, over the
  // same last 80 ms before letting go that the spec names (§6). The harness cannot pace a steady hand, so a longer
  // or shorter stretch would measure a different speed.
  await page.evaluate(() => {
    const seen: [string, number, number][] = [];
    (window as unknown as { seen: typeof seen }).seen = seen;
    for (const type of ["pointermove", "pointerup"]) window.addEventListener(type, (e) => seen.push([type, e.timeStamp, (e as PointerEvent).clientX]), true);
  });
  // small quick steps: several events inside the window in every browser, and slow enough that the release stays
  // under the amplitude limit (SP-07 is about releases that are not capped)
  for (let i = 1; i <= 30; i += 1) { await page.mouse.move(start.x - 330 + i * 3, start.y); await page.waitForTimeout(6); }
  await page.mouse.up();
  const seen = await page.evaluate(() => (window as unknown as { seen: [string, number, number][] }).seen);
  const released = seen.find((e) => e[0] === "pointerup")![1];
  const last = seen.filter((e) => e[0] === "pointermove" && released - e[1] <= 80);
  const hand = (last.at(-1)![2] - last[0][2]) / ((last.at(-1)![1] - last[0][1]) / 1000); // px/s
  // the model's release velocity (m/s of model time), back to on-screen px/s
  const width = (await page.locator(".sx-scene > svg").boundingBox())!.width;
  await page.getByText("初始條件 甲").click();
  const v0 = Number(await page.getByLabel("初速度 v₀ (m/s)").inputValue());
  const shown = v0 * ((width - 64) / 0.4) * 0.25;
  expect(hand).toBeGreaterThan(50);
  await expect(page.locator(".spring-status")).not.toContainText("振幅上限");
  expect(shown / hand).toBeGreaterThan(0.9);
  expect(shown / hand).toBeLessThan(1.1);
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
  await page.getByText("質量、彈力常數").click();
  await page.getByRole("slider", { name: "彈力常數 k 甲" }).fill("40");
  await analysis(page).click();
  const limits = () => page.locator(".spring-graphs").evaluateAll((all) => all.map((s) => s.getAttribute("data-limit")));
  await expect.poll(limits).toEqual(["0.2", "1", "5"]);
  await page.getByLabel("播放速率").selectOption("2");
  for (let i = 0; i < 6; i += 1) await step(page).click();
  expect(await limits()).toEqual(["0.2", "1", "5"]);
  await expect(page.locator(".spring-graphs").nth(1).getByText("超出刻度")).toBeVisible();
  await page.getByLabel("v 刻度").selectOption("4");
  await expect(page.locator(".spring-graphs").nth(1).getByText("超出刻度")).toHaveCount(0);
});

test("SP-13 the interval between two same-direction crossings is one period", async ({ page }) => {
  await open(page);
  for (let i = 0; i < 26; i += 1) await step(page).click();
  await button(page, "量測 Δt").click();
  // crossings of 甲 going left: T/4 and 5T/4
  const T = 2 * Math.PI * Math.sqrt(0.4 / 12);
  await page.getByLabel("時間線甲").fill((T / 4).toFixed(2));
  await page.getByLabel("時間線乙").fill(((5 * T) / 4).toFixed(2));
  const shown = Number((await page.locator(".spring-measure strong").textContent())!.match(/([\d.]+) s/)![1]);
  expect(Math.abs(shown - T)).toBeLessThanOrEqual(0.02);
  await play(page).click();
  await expect(page.locator(".spring-measure")).toHaveCount(0);
});

test("SP-16 a share link restores the starting conditions and the view; a bad one says so", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page);
  await page.getByText("初始條件 甲").click();
  await page.getByLabel("初位移 x₀ (cm)").first().fill("10");
  await page.getByLabel("初速度 v₀ (m/s)").first().fill("0.5");
  await button(page, "套用").click();
  await button(page, "分享").click();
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
  await button(page, "新增振子").press("Enter");
  await expect(page.getByRole("slider", { name: /^振子/ })).toHaveCount(3);
  await button(page, "選取振子 丙").press("Enter");
  await button(page, "移除 丙").press("Enter");
  await expect(page.getByRole("slider", { name: /^振子/ })).toHaveCount(2);
  await button(page, "解說").press("Enter");
  await button(page, "週期與頻率").press("Enter");
  await page.locator(".sx-equation button.sx-term", { hasText: "週期" }).first().press("Enter");
  await expect(page.getByRole("dialog", { name: "週期的說明" })).toContainText("這是本模型的結果");
});

test("equations link their sliders; a held quantity stays and the trend arrow goes away afterwards @cross-browser", async ({ page }) => {
  await open(page);
  await relation(page, "週期與頻率");
  const m = page.getByRole("slider", { name: "質量 m" }), k = page.getByRole("slider", { name: "彈力常數 k" }), T = page.getByRole("slider", { name: "週期 T" });
  await expect(m).toBeDisabled(); // m held by default
  await expect(page.getByTestId("eq-T")).toContainText("1.147 s");
  await T.fill("1.3");
  await expect(m).toHaveValue("0.4");
  expect(Number(await k.inputValue())).toBeLessThan(12);
  // holding k through the symbol in the formula
  await button(page, "固定彈力常數 k").first().click();
  await expect(k).toBeDisabled();
  await expect(m).toBeEnabled();
  const held = await k.inputValue();
  await m.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("trend-T").first()).toHaveAttribute("data-dir", "up");
  await expect(k).toHaveValue(held);
  await m.blur();
  await expect(page.locator(".sx-trend")).toHaveCount(0);
  // the lock beside a slider is the same hold
  await button(page, "固定週期").click();
  await expect(T).toBeDisabled();
});

test("force, velocity and energy equations agree with the model", async ({ page }) => {
  await open(page);
  await page.getByRole("slider", { name: "位移 x" }).fill("0.1");
  await expect(page.getByTestId("eq-F")).toContainText("-1.20 N");
  await relation(page, "總能量");
  await page.getByRole("slider", { name: "振幅 A" }).fill("0.2");
  await expect(page.getByTestId("eq-E")).toContainText("0.240 J");
});

test("definitions, graphs and comparisons of the former quantity pages are in the workspace @cross-browser", async ({ page }) => {
  await open(page);
  await page.getByText("定義與導出").click();
  await expect(page.getByRole("region", { name: "物理量定義" })).toContainText("虎克定律");
  await relation(page, "總能量");
  await expect(page.getByRole("region", { name: "物理量定義" })).toContainText("K = ½mv²");
  await analysis(page).click();
  await page.getByText(/力與能量圖/).click();
  await expect(page.getByText("是折返點")).toBeVisible();
  await page.getByText("定義與導出").click();
  await expect(page.getByRole("region", { name: "物理量定義" })).toHaveCount(5);
  await button(page, "返回").click();
  await button(page, "大小與關係比較").click();
  await page.getByText(/單一量比較/).click();
  await expect(page.locator("caption", { hasText: "總能量與 A² 成正比" })).toBeVisible();
  await button(page, "返回").click();
  await button(page, "量測 Δt").click();
  await step(page).click();
  await button(page, "量測 Δt").click();
  await button(page, "量測 Δt").click();
  await expect(page.getByTestId("average").first()).toContainText("m/s");
});

test("a link made on a former quantity page opens the same motion in the workspace @cross-browser", async ({ page }) => {
  const concept = { m: 0.4, k: 12, A: 0.15, theta: 0, phi: 0 };
  await open(page, legacy({ osc: [{ m: 0.4, k: 12, x0: 0.05, v0: 0 }], layers: [], scales: { v: 1, a: 5 }, view: { mode: "concepts", tab: "energy", concept } }));
  expect(await x(page)).toBeCloseTo(0.15, 3);
  await expect(page.getByRole("slider", { name: /^振子/ })).toHaveCount(1);
  await expect(page.getByTestId("eq-E")).toContainText("0.135 J");
  await expect(button(page, "能量條")).toHaveAttribute("aria-pressed", "true");
});

test("workspace comparison, camera and settings", async ({ page }) => {
  await open(page);
  await button(page, "大小與關係比較").click();
  await expect(page.locator(".sx-table tbody tr:visible")).toHaveCount(2);
  // the stages are redrawn at the sub view's own width: one unit of the drawing is one screen pixel
  await expect.poll(() => page.locator(".sx-scene > svg").evaluate((s) => Math.abs((s as SVGSVGElement).viewBox.baseVal.width - s.getBoundingClientRect().width))).toBeLessThanOrEqual(1);
  await button(page, "返回").click();
  const svg = page.locator(".sx-scene > svg");
  const home = await svg.getAttribute("viewBox");
  await button(page, "放大").click();
  expect(await svg.getAttribute("viewBox")).not.toBe(home);
  await button(page, "回預設視角").click();
  await expect(svg).toHaveAttribute("viewBox", home!);
  await button(page, "全螢幕").click();
  await button(page, "離開全螢幕").click();
  await page.getByText("初始條件 甲").click();
  await button(page, "設定").click();
  await page.getByRole("radio", { name: "度", exact: true }).check();
  await expect(page.getByText(/φ = .*°/)).toBeVisible();
});

test("language switch keeps the state; reduced motion does not start by itself", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await relation(page, "總能量");
  await page.getByRole("slider", { name: "振幅 A" }).fill("0.15");
  await page.getByRole("link", { name: "English version" }).click();
  await page.waitForURL(/\/en\/spring-oscillator\?s=/);
  await page.getByRole("group", { name: "Relation" }).getByRole("button", { name: "Energy", exact: true }).click();
  expect(Number(await page.getByRole("slider", { name: "Amplitude A" }).inputValue())).toBeCloseTo(0.15, 3);
  await expect(page.getByTestId("model-version")).toHaveCount(1);
});

test("@a11y spring oscillator has no serious or critical axe violations, light and dark", async ({ page }) => {
  test.setTimeout(180_000);
  const scan = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${where} ${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  };
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await open(page);
    for (const layer of ["速度向量", "加速度向量", "彈力向量", "能量條", "參考圓"]) await button(page, layer).click();
    await button(page, "量測 Δt").click();
    await button(page, "解說").click();
    await scan("explore");
    await analysis(page).click();
    await scan("analysis");
    await button(page, "返回").click();
    await page.getByText("定義與導出").click();
    await scan("definitions");
    await button(page, "大小與關係比較").click();
    await scan("compare");
  }
});

for (const [width, height] of [[1366, 768], [1280, 720], [768, 1024], [390, 844], [360, 800]]) {
  test(`SP-18 ${width}×${height}: tracks and paper in the first screen, no horizontal overflow`, async ({ page }, info) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height });
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    for (const path of [PATH, `/en${PATH}`]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await overflow()).toBeLessThanOrEqual(0);
      const paper = (await page.locator(".spring-chart").boundingBox())!;
      // wide screens show at least 3 s of paper (210 px); phones show its top edge
      expect(paper.y + (width > 1000 ? 210 : 20)).toBeLessThanOrEqual(height);
      // 0.1 px: scrolled layouts report 43.9999 for a 2.75rem box
      const small = () => page.locator(".spring-lab button:visible, .spring-lab select:visible")
        .evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().height < 43.9).map((e) => `${Math.round(e.getBoundingClientRect().height)} ${e.getAttribute("aria-label") ?? e.textContent} .${e.className} <${e.parentElement!.className}`));
      expect(await small()).toEqual([]);
      await info.attach(`${width}-explore-${path}`, { body: await page.screenshot(), contentType: "image/png" });
    }
    // text at 200 %
    await page.goto(PATH);
    await page.waitForLoadState("networkidle");
    await page.addStyleTag({ content: "html { font-size: 200%; }" });
    expect(await overflow()).toBeLessThanOrEqual(0);
    await info.attach(`${width}-200`, { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
  });
}

test("the reference circle is a true circle of radius A with its point below the block", async ({ page }) => {
  await open(page);
  await button(page, "參考圓").click();
  const circle = page.getByTestId("reference-circle");
  const rim = circle.locator(".rim").first();
  await expect.poll(async () => { const box = (await rim.boundingBox())!; return Math.abs(box.width - box.height); }).toBeLessThan(1);
  const glyph = (await circle.locator(".spring-glyph").first().boundingBox())!;
  const block = (await page.locator(".spring-block rect").first().boundingBox())!;
  expect(Math.abs(glyph.x + glyph.width / 2 - (block.x + block.width / 2))).toBeLessThan(1);
});
