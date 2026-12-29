import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PATH = "/rotating-disk";
const stage = (page: Page) => page.locator('[data-stage3d="rotating-disk"]');
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const speed = (page: Page) => page.getByRole("slider", { name: "目標轉速 ω*" });
const chip = (page: Page, n: number) => page.getByTestId(`puck-${n}`);
const time = async (page: Page) => Number((await page.getByTestId("time").textContent())!.match(/([\d.]+) s/)![1]);
const radius = async (page: Page) => Number((await page.getByRole("slider", { name: "放置半徑 r" }).inputValue()));
const pose = (page: Page) => stage(page).evaluate((el) => ["view", "projection", "azimuth", "elevation", "span"].map((k) => (el as HTMLElement).dataset[k]).join("|"));
type Hook = { __stage3d: { project: (id: string) => { x: number; y: number } | null; projectPoint: (p: number[]) => { x: number; y: number } } };
const at = (page: Page, id: string) => stage(page).evaluate((el, id) => (el as unknown as Hook).__stage3d.project(id)!, id);
const point = (page: Page, p: number[]) => stage(page).evaluate((el, p) => (el as unknown as Hook).__stage3d.projectPoint(p), p);

async function open(page: Page, query = "", path = PATH) {
  await page.goto(path + query);
  await expect(page.locator(".sx-modes")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(stage(page)).toHaveAttribute("data-frames", /\d+/);
}
/** Pause and go back to t = 0, so that positions are known. */
async function still(page: Page) {
  if (await button(page, "暫停").count()) await button(page, "暫停").click();
  await button(page, "回到起點").click();
}

test("opens straight into the workspace with three pucks and nothing to answer @cross-browser @mobile", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page);
  await expect(page.getByRole("button", { name: /認識物理量|自由探索/ })).toHaveCount(0);
  for (const n of [1, 2, 3]) await expect(chip(page, n)).toHaveAttribute("data-state", "stuck");
  await expect(page.locator("input[required], input[type=radio]")).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("spinning up throws the outer puck first and leaves its mark; putting back restores @cross-browser", async ({ page }) => {
  await open(page);
  await page.getByLabel("播放倍率").selectOption("2");
  await speed(page).fill("4.2");
  await expect(chip(page, 2)).toHaveAttribute("data-state", "gone", { timeout: 20_000 });
  await expect(chip(page, 1)).toHaveAttribute("data-state", "stuck");
  await expect(chip(page, 3)).toHaveAttribute("data-state", "stuck");
  await button(page, "回到起點").click();
  await expect(speed(page)).toHaveValue("4.2"); // the time bar restarts the same experiment
  await button(page, "放回原位").click();
  await expect(chip(page, 2)).toHaveAttribute("data-state", "stuck");
  await expect(speed(page)).toHaveValue("0");
  expect(await time(page)).toBe(0);
});

test("the readout separates the actual force from the maximum, and the tangential part while speeding up", async ({ page }) => {
  await open(page);
  await still(page); // at rest, target 0
  await speed(page).fill("3");
  await button(page, "暫停").click();
  await button(page, "前進一步").click();
  await expect(page.getByTestId("puck-readout")).toContainText("切向");
  await expect(page.getByTestId("disk-now")).toContainText("1.20 rad/s²");
  await button(page, "播放").click();
  await expect(page.getByTestId("disk-now")).toContainText("3.00 rad/s", { timeout: 20_000 });
  // m = 0.20 kg, r = 0.18 m, ω = 3: f = mω²r = 0.324 N, maximum 0.4 × 0.2 × 9.80665 = 0.785 N
  await expect(page.getByTestId("friction")).toHaveText("0.324 N");
  await expect(page.getByTestId("friction-max")).toHaveText("0.785 N");
});

test("time control: paused time stands still, steps forward and back", async ({ page }) => {
  await open(page);
  await still(page);
  await button(page, "前進一步").click();
  await button(page, "前進一步").click();
  expect(await time(page)).toBeCloseTo(0.1, 2);
  await button(page, "後退一步").click();
  expect(await time(page)).toBeCloseTo(0.05, 2);
  await page.waitForTimeout(400);
  expect(await time(page)).toBeCloseTo(0.05, 2);
});

test("camera views, projection and orbit never change the physics @cross-browser @mobile", async ({ page }) => {
  await open(page);
  await still(page);
  await speed(page).fill("2");
  await button(page, "暫停").click();
  for (let i = 0; i < 4; i += 1) await button(page, "前進一步").click();
  const before = [await time(page), await page.getByTestId("disk-now").textContent(), await page.getByTestId("puck-readout").textContent()];
  const first = await pose(page);
  await button(page, "俯視").click();
  await expect(stage(page)).toHaveAttribute("data-view", "top");
  await button(page, "正交投影").click();
  await expect(stage(page)).toHaveAttribute("data-projection", "orthographic");
  await button(page, "側視").click();
  await button(page, "放大").click();
  const canvas = stage(page).getByRole("application");
  await canvas.focus();
  for (const key of ["ArrowLeft", "ArrowUp", "Shift+ArrowRight", "+", "0"]) await page.keyboard.press(key);
  await button(page, "斜視").click();
  await button(page, "正交投影").click();
  await button(page, "回預設視角").click();
  await expect.poll(() => pose(page)).toBe(first);
  expect([await time(page), await page.getByTestId("disk-now").textContent(), await page.getByTestId("puck-readout").textContent()]).toEqual(before);
});

test("dragging a puck moves it without orbiting; dragging empty space orbits without moving it", async ({ page }) => {
  await open(page);
  await still(page);
  await button(page, "俯視").click();
  await chip(page, 1).click();
  const r0 = await radius(page);
  const start = await pose(page);
  const from = await at(page, "puck-1");
  const to = await point(page, [0, -0.3, 0]);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await expect(page.getByTestId("puck-readout")).toContainText("未接觸盤面");
  await expect(page.getByTestId("friction")).toHaveCount(0);
  await page.mouse.up();
  await expect(chip(page, 1)).toHaveAttribute("data-state", "stuck");
  expect(await radius(page)).toBeCloseTo(0.3, 1);
  expect(await radius(page)).not.toBe(r0);
  expect(await pose(page)).toBe(start);
  const r1 = await radius(page);
  const box = (await stage(page).getByRole("application").boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => pose(page)).not.toBe(start);
  expect(await radius(page)).toBe(r1);
});

test("dragging a puck off the disk removes it; the tray places one by click and by drag", async ({ page }) => {
  await open(page);
  await still(page);
  await button(page, "俯視").click();
  const from = await at(page, "puck-3");
  const out = await point(page, [-0.6, 0.0, 0]);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(out.x, out.y, { steps: 6 });
  await page.mouse.up();
  await expect(chip(page, 3)).toHaveCount(0);
  await button(page, /滑面圓片/).click();
  await expect(chip(page, 4)).toHaveAttribute("data-state", "stuck");
  const tray = (await button(page, /橡膠圓片/).boundingBox())!;
  await stage(page).scrollIntoViewIfNeeded();
  const target = await point(page, [0, 0.25, 0]);
  await page.mouse.move(tray.x + 20, tray.y + tray.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 6 });
  await page.mouse.up();
  await expect(chip(page, 5)).toBeVisible();
  expect(await radius(page)).toBeCloseTo(0.25, 1);
});

test("flicking the disk sets the motor target in the direction of the hand", async ({ page }) => {
  await open(page);
  await still(page);
  await button(page, "俯視").click();
  const path = [0, 1, 2, 3, 4, 5].map((i) => [0.42 * Math.cos(0.4 + i * 0.22), 0.42 * Math.sin(0.4 + i * 0.22), 0]);
  const screen = [];
  for (const p of path) screen.push(await point(page, p));
  await page.mouse.move(screen[0].x, screen[0].y);
  await page.mouse.down();
  for (const p of screen.slice(1)) { await page.mouse.move(p.x, p.y); await page.waitForTimeout(16); }
  await page.mouse.up();
  await expect(page.getByTestId("flick")).toContainText("撥盤");
  expect(Number(await speed(page).inputValue())).toBeGreaterThan(0.5); // counter-clockwise is positive
  await expect(button(page, "暫停")).toBeVisible();
});

test("keyboard alone: spin, choose, move and remove a puck", async ({ page }) => {
  await open(page);
  await still(page);
  await speed(page).focus();
  await page.keyboard.press("End");
  await expect(speed(page)).toHaveValue("8");
  await chip(page, 1).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Shift+ArrowRight");
  expect(await radius(page)).toBeCloseTo(0.23, 3);
  await page.keyboard.press("Delete");
  await expect(chip(page, 1)).toHaveCount(0);
});

test("equations: the held quantity stays while another moves", async ({ page }) => {
  await open(page);
  await still(page);
  const group = page.getByRole("group", { name: "向心加速度關係" });
  await group.getByRole("slider", { name: "目標／穩定角速度 ω" }).fill("4");
  await expect(page.getByTestId("eq-a")).toHaveText("2.88 m/s² = (4.00 rad/s)² × 0.180 m");
  await expect(group.getByRole("slider", { name: "離轉軸距離 r" })).toBeDisabled();
  await button(page, "暫停").click();
  await group.getByRole("button", { name: "固定目標／穩定角速度", exact: true }).click();
  await group.getByRole("slider", { name: "穩定轉動的向心加速度 a" }).fill("4.8");
  await expect(group.getByRole("slider", { name: "目標／穩定角速度 ω" })).toHaveValue("4");
  expect(await radius(page)).toBeCloseTo(0.3, 3);
  const critical = page.getByRole("group", { name: "臨界角速度關係" });
  await expect(critical.getByRole("slider", { name: "靜摩擦係數 μ" })).toBeDisabled();
});

test("two frames: riding the disk keeps the same state", async ({ page }) => {
  await open(page);
  await still(page);
  await speed(page).fill("2");
  await button(page, "暫停").click();
  for (let i = 0; i < 6; i += 1) await button(page, "前進一步").click();
  const before = await page.getByTestId("puck-readout").textContent();
  const ground = await at(page, "puck-1");
  await button(page, /隨盤旋轉/).click();
  await expect.poll(async () => Math.hypot((await at(page, "puck-1")).x - ground.x, (await at(page, "puck-1")).y - ground.y)).toBeGreaterThan(5);
  expect(await page.getByTestId("puck-readout").textContent()).toBe(before);
});

test("share keeps the starting setup, opens paused at t = 0, and refuses a bad link @cross-browser", async ({ page }) => {
  await open(page);
  await still(page);
  await speed(page).fill("2.5");
  await button(page, "暫停").click();
  await button(page, "分享").click();
  await expect(page).toHaveURL(/\?s=/);
  const query = new URL(page.url()).search;
  await open(page, query);
  await expect(speed(page)).toHaveValue("2.5");
  await expect(button(page, "播放")).toBeVisible();
  expect(await time(page)).toBe(0);
  await expect(page.getByTestId("disk-now")).toContainText("0.00 rad/s");
  await open(page, "?s=garbage");
  await expect(page.getByTestId("share-status")).toContainText("無法讀取");
});

test("reset restores the default scene", async ({ page }) => {
  await open(page);
  await speed(page).fill("6");
  await button(page, /滑面圓片/).click();
  await button(page, "重設").click();
  await expect(speed(page)).toHaveValue("0");
  await expect(chip(page, 4)).toHaveCount(0);
  for (const n of [1, 2, 3]) await expect(chip(page, n)).toHaveAttribute("data-state", "stuck");
});

const legacy = (data: object) => `?s=${Buffer.from(JSON.stringify({ v: 1, model: "disk-kinetic-1", ...data })).toString("base64url")}`;

test("explanations and secondary views carry the quantity text; Escape returns @mobile", async ({ page }) => {
  await open(page);
  await button(page, "解說").click();
  await expect(page.locator("main")).toContainText("同一段運動");
  await button(page, "圖形與推導分析").click();
  await expect(page.getByRole("region", { name: /圖形與推導分析/ })).toContainText("加速越猛");
  await page.keyboard.press("Escape");
  await button(page, "大小與關係比較").click();
  await expect(page.getByTestId("compare-1")).toContainText("v = ωr");
  await page.keyboard.press("Escape");
  await expect(button(page, "大小與關係比較")).toBeFocused();
});

test("a link made on a former quantity page opens that scene in the workspace", async ({ page }) => {
  await page.goto(PATH + legacy({ setup: { omega: 0, alphaMax: 1.2, kappa: 0.8, pucks: [{ mu: 0.4, m: 0.2, r: 0.18, phi: 0 }] }, layers: [], mode: "concepts", tab: "speed", frame: "ground" }));
  await expect(speed(page)).toHaveValue("2");
  await expect(chip(page, 2)).toBeVisible();
  await expect(chip(page, 3)).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "速度（地面系）", exact: true })).toBeChecked();
});

test("English route and language link carry the setup @cross-browser", async ({ page }) => {
  await open(page);
  await still(page);
  await speed(page).fill("1.5");
  await page.getByRole("link", { name: "English version" }).click();
  await expect(page).toHaveURL(/\/en\/rotating-disk\?s=/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rotating Disk");
  await expect(page.getByRole("slider", { name: "Target speed ω*" })).toHaveValue("1.5");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  expect(await page.locator("main").textContent()).not.toMatch(/[一-鿿]{3}/);
});

test("reduced motion does not auto-play", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await expect(button(page, "播放")).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe: no serious or critical violations, ${colorScheme} @mobile`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await open(page);
    const check = async () => {
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    };
    await check();
    await button(page, "大小與關係比較").click();
    await check();
    await page.keyboard.press("Escape");
    await button(page, "圖形與推導分析").click();
    await check();
  });
}

test("200% text: no horizontal overflow, controls still work @mobile", async ({ page }) => {
  await open(page);
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(1);
  await speed(page).fill("2");
  await button(page, "解說").click();
  expect(await overflow()).toBeLessThanOrEqual(1);
});

test("without WebGL there is a message and no substitute drawing @cross-browser", async ({ page }) => {
  await page.goto(`${PATH}?nowebgl=1`);
  await expect(page.getByTestId("stage3d-problem")).toBeVisible();
  await expect(stage(page).locator("canvas")).toHaveCount(0);
});

test("full screen keeps the time bar and the state; Escape leaves", async ({ page }) => {
  await open(page);
  await still(page);
  await button(page, "前進一步").click();
  await button(page, "全螢幕").click();
  await expect(stage(page).getByRole("button", { name: "播放" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(page, "全螢幕")).toBeVisible();
  expect(await time(page)).toBeCloseTo(0.05, 2);
});

test("a paused puck asked for more than friction can give says so and shows no static friction", async ({ page }) => {
  await open(page);
  await still(page);
  await speed(page).fill("3");
  await expect(page.getByTestId("disk-now")).toContainText("3.00 rad/s", { timeout: 20_000 });
  await button(page, "暫停").click();
  await page.getByRole("slider", { name: "放置半徑 r" }).fill("0.45");
  await expect(page.getByTestId("puck-readout")).toContainText("超過靜摩擦上限");
  await expect(page.getByTestId("friction")).toHaveCount(0);
  await expect(page.getByTestId("friction-needed")).toBeVisible();
});

test("a puck off the disk has no ωr speed, and its position controls are off", async ({ page }) => {
  await open(page);
  await page.getByLabel("播放倍率").selectOption("2");
  await speed(page).fill("4.2");
  await expect(chip(page, 2)).toHaveAttribute("data-state", "gone", { timeout: 20_000 });
  await chip(page, 2).click();
  await expect(page.getByRole("slider", { name: "放置半徑 r" })).toBeDisabled();
  await expect(page.getByRole("group", { name: "臨界角速度關係" }).getByRole("slider", { name: "離轉軸距離 r" })).toBeDisabled();
  await button(page, "暫停").click();
  await expect(page.getByTestId("puck-readout")).toContainText("已滑出盤面");
});

for (const view of ["固定視角", "隨盤旋轉"]) {
  test(`holding the disk still brakes it (${view})`, async ({ page }) => {
    await open(page);
    await still(page);
    await button(page, "俯視").click();
    await speed(page).fill("2");
    await expect(page.getByTestId("disk-now")).toContainText("2.00 rad/s", { timeout: 20_000 });
    await button(page, "暫停").click();
    await button(page, new RegExp(view)).click();
    const p = await point(page, [0, -0.45, 0]);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.up(); // a short tap does nothing
    await expect(speed(page)).toHaveValue("2");
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
    await expect(speed(page)).toHaveValue("0");
    await expect(page.getByTestId("flick")).toContainText("煞停");
  });
}

test("riding the disk, a puck under a still finger stays there while the clock waits", async ({ page }) => {
  await open(page);
  await still(page);
  await button(page, "俯視").click();
  await speed(page).fill("1");
  await button(page, /隨盤旋轉/).click();
  await expect(page.getByTestId("frame-note")).toContainText("不畫虛構力");
  await expect(button(page, "暫停")).toBeVisible();
  const from = await at(page, "puck-1");
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 30, { steps: 4 });
  await page.waitForTimeout(600);
  const held = await at(page, "puck-1");
  expect(Math.hypot(held.x - from.x - 40, held.y - from.y - 30)).toBeLessThan(12);
  await page.mouse.up();
  await expect(button(page, "暫停")).toBeVisible(); // playing again
});

test("step back still works after a hand edit", async ({ page }) => {
  await open(page);
  await still(page);
  await button(page, "前進一步").click();
  await button(page, "前進一步").click();
  await page.getByRole("slider", { name: "μs", exact: true }).fill("0.9");
  await button(page, "後退一步").click();
  expect(await time(page)).toBeCloseTo(0.05, 2);
});
