import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { DEFAULT_SETUP } from "../../models/banked-turn";
import { encodeBankShare } from "../../models/banked-turn-serialization";

const PATH = "/banked-turn";
const slider = (page: Page, name: string) => page.getByRole("slider", { name, exact: true });
const speed = (page: Page) => slider(page, "車速 v");
const bank = (page: Page) => slider(page, "傾角 θ");
const radius = (page: Page) => slider(page, "彎道半徑 r");
const mu = (page: Page) => slider(page, "靜摩擦係數 μs");
const situation = (page: Page) => page.getByTestId("situation");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const relation = (page: Page, name: string) => page.getByRole("group", { name: "關係式" }).getByRole("button", { name, exact: true });
const stage = (page: Page) => page.locator('[data-stage3d="banked-turn"]');
const time = (page: Page) => page.getByTestId("time").first();
const playButton = (page: Page) => page.locator(".sx-main > .bank-time .sx-play");
const project = (page: Page, id: string) => stage(page).evaluate((el, key) => (el as unknown as { __stage3d: { project: (k: string) => { x: number; y: number } } }).__stage3d.project(key), id);
/** the azimuth the camera has drawn, after at least one frame */
const azimuth = async (page: Page) => Number(await stage(page).getAttribute("data-azimuth"));

async function open(page: Page, query = "", path = PATH) {
  await page.goto(path + query);
  await expect(page.locator(".sx-mode")).toBeVisible();
  await page.waitForLoadState("networkidle");
}
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test("opens paused in free exploration with a 3D road and nothing to answer @cross-browser", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page);
  await expect(button(page, "自由探索")).toHaveAttribute("aria-pressed", "true");
  await expect(stage(page).locator("canvas")).toBeVisible();
  await expect(stage(page)).toHaveAttribute("data-view", "oblique");
  await expect(time(page)).toHaveText("t = 0.00 s");
  await expect(playButton(page)).toHaveText("播放");
  await expect(situation(page)).toHaveAttribute("data-kind", "friction-up");
  await expect(page.getByTestId("eq-N")).toContainText("10.18 kN");
  await expect(page.getByTestId("eq-f")).toContainText("0.71 kN");
  await expect(page.locator("input[required], input[type=radio]")).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test("friction changes direction across the design speed; outside the range the motion is refused @cross-browser", async ({ page }) => {
  await open(page);
  await relation(page, "速率範圍").click();
  await expect(page.getByTestId("v-min")).toHaveText("10.95 m/s");
  await expect(page.getByTestId("v-design")).toHaveText("16.90 m/s");
  await expect(page.getByTestId("v-max")).toHaveText("21.84 m/s");
  await expect(situation(page)).toContainText("沿坡向上");
  await button(page, "車速設為理想車速 v₀").click();
  await expect(situation(page)).toHaveAttribute("data-kind", "design");
  await speed(page).fill("20");
  await expect(situation(page)).toHaveAttribute("data-kind", "friction-down");
  await expect(situation(page)).toContainText("沿坡向下");
  await playButton(page).click();
  await expect(playButton(page)).toHaveText("暫停");
  await speed(page).fill("30");
  await expect(situation(page)).toHaveAttribute("data-kind", "slides-out");
  await expect(situation(page)).toContainText("無法維持");
  await expect(playButton(page)).toBeDisabled();
  await expect(playButton(page)).toHaveText("播放");
  await expect(stage(page).locator('[data-label="N"]')).toHaveText("所需 N");
  await expect(stage(page).locator('[data-label="slip"]')).toBeVisible();
  await expect(stage(page).locator('[data-label="net"]')).toBeHidden();
  await speed(page).fill("5");
  await expect(situation(page)).toHaveAttribute("data-kind", "slides-down");
  await speed(page).fill("15");
  await expect(playButton(page)).toBeEnabled();
  await expect(stage(page).locator('[data-label="slip"]')).toBeHidden();
});

test("zero friction, no upper limit and the flat road", async ({ page }) => {
  await open(page);
  await relation(page, "速率範圍").click();
  await mu(page).fill("0");
  await expect(situation(page)).toHaveAttribute("data-kind", "slides-down");
  await button(page, "車速設為理想車速 v₀").click();
  await expect(situation(page)).toHaveAttribute("data-kind", "design");
  await bank(page).fill("45");
  await mu(page).fill("1.2");
  await expect(page.getByTestId("v-max")).toHaveText("無上限（此模型）");
  await expect(page.locator(".bank-band")).toContainText("上限：無（此模型）");
  await bank(page).fill("0");
  await mu(page).fill("0.6");
  await speed(page).fill("10");
  await expect(situation(page)).toContainText("水平指向圓心");
  await expect(page.getByTestId("v-max")).toHaveText("21.70 m/s");
  await speed(page).fill("0");
  await expect(situation(page)).toContainText("靜止");
});

test("each lockable equation holds exactly one quantity, from the symbol or the lock @cross-browser", async ({ page }) => {
  await open(page);
  await relation(page, "理想車速").click();
  const v0 = slider(page, "理想車速 v₀");
  await expect(radius(page)).toBeDisabled();
  await bank(page).fill("30");
  await expect(radius(page)).toHaveValue("80");
  expect(Number(await v0.inputValue())).toBeGreaterThan(21);
  await button(page, "固定理想車速 v₀").click();
  await expect(v0).toBeDisabled();
  const held = await v0.inputValue();
  await radius(page).fill("160");
  expect(Number(await v0.inputValue())).toBeCloseTo(Number(held), 1);
  expect(Number(await bank(page).inputValue())).toBeLessThan(20);
  await relation(page, "加速度").click();
  const a = slider(page, "向心加速度 a");
  await page.locator(".sx-lock").and(button(page, "固定向心加速度")).click();
  const before = await a.inputValue();
  await radius(page).fill("80");
  expect(Number(await a.inputValue())).toBeCloseTo(Number(before), 1);
  await expect(page.locator(".sx-lock[aria-pressed=true]")).toHaveCount(1);
});

test("time control: play, pause, step, back, restart; rate changes only how fast it runs", async ({ page }) => {
  await open(page);
  await button(page, "前進一步").click();
  await expect(time(page)).toHaveText("t = 1.00 s");
  await button(page, "後退一步").click();
  await expect(time(page)).toHaveText("t = 0.00 s");
  await page.getByLabel("播放倍率").selectOption("4");
  await playButton(page).click();
  await expect.poll(async () => Number((await time(page).textContent())!.match(/[\d.]+/)![0])).toBeGreaterThan(1);
  await playButton(page).click();
  const stopped = await time(page).textContent();
  await page.waitForTimeout(250);
  await expect(time(page)).toHaveText(stopped!);
  await expect(speed(page)).toHaveValue("15");
  await button(page, "回到起點").click();
  await expect(time(page)).toHaveText("t = 0.00 s");
});

test("camera presets, orbit, keyboard, projection and full screen never change the physics @cross-browser", async ({ page }) => {
  await open(page);
  await button(page, "前進一步").click();
  const state = async () => [await time(page).textContent(), await speed(page).inputValue(), await bank(page).inputValue(), await radius(page).inputValue()];
  const before = await state();
  for (const [name, id] of [["俯視", "top"], ["側視", "side"], ["跟車", "follow"], ["徑向截面", "section"], ["斜視", "oblique"]]) {
    await stage(page).getByRole("button", { name, exact: true }).click();
    await expect(stage(page)).toHaveAttribute("data-view", id);
  }
  await button(page, "正交投影").click();
  await expect(stage(page)).toHaveAttribute("data-projection", "orthographic");
  const start = await azimuth(page);
  await stage(page).getByRole("application").focus();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => azimuth(page)).not.toBe(start);
  await page.keyboard.press("+");
  await page.keyboard.press("0");
  await expect.poll(() => azimuth(page)).toBe(start);
  await button(page, "全螢幕").click();
  await expect(stage(page)).toHaveClass(/is-full/);
  await button(page, "離開全螢幕").click();
  expect(await state()).toEqual(before);
});

test("dragging a road handle changes the road and not the camera; dragging elsewhere orbits and not the road", async ({ page }) => {
  await open(page);
  await stage(page).scrollIntoViewIfNeeded();
  const start = await azimuth(page);
  const knob = (await project(page, "bank"))!;
  await page.mouse.move(knob.x, knob.y);
  await page.mouse.down();
  await page.mouse.move(knob.x, knob.y - 50, { steps: 6 });
  await page.mouse.up();
  expect(Number(await bank(page).inputValue())).toBeGreaterThan(20);
  expect(await azimuth(page)).toBe(start);
  const angle = await bank(page).inputValue();
  const handle = (await project(page, "radius"))!;
  await page.mouse.move(handle.x, handle.y);
  await page.mouse.down();
  await page.mouse.move(handle.x - 60, handle.y, { steps: 6 });
  await page.mouse.up();
  expect(Number(await radius(page).inputValue())).toBeGreaterThan(80);
  const r = await radius(page).inputValue();
  const box = (await stage(page).locator("canvas").boundingBox())!;
  await page.mouse.move(box.x + 60, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 90, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => azimuth(page)).not.toBe(start);
  await expect(bank(page)).toHaveValue(angle);
  await expect(radius(page)).toHaveValue(r);
});

test("the speed band is a slider for pointer and keyboard", async ({ page }) => {
  await open(page);
  const band = slider(page, "車速（速率帶）");
  await band.focus();
  await page.keyboard.press("ArrowRight");
  await expect(speed(page)).toHaveValue("15.5");
  await page.keyboard.press("Shift+ArrowRight");
  await expect(speed(page)).toHaveValue("20.5");
  const track = (await page.locator(".bank-track").boundingBox())!;
  await page.mouse.click(track.x + track.width / 2, track.y + 4);
  await expect(speed(page)).toHaveValue("30");
});

test("share restores the starting setup paused; bad strings fail closed; reset returns to the defaults", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await open(page);
  await speed(page).fill("18");
  await mu(page).fill("0.35");
  await button(page, "分享").click();
  await expect.poll(() => new URL(page.url()).searchParams.get("s")).toBeTruthy();
  const s = new URL(page.url()).searchParams.get("s")!;
  await open(page, `?s=${s}`);
  await expect(speed(page)).toHaveValue("18");
  await expect(mu(page)).toHaveValue("0.35");
  await expect(time(page)).toHaveText("t = 0.00 s");
  await expect(playButton(page)).toHaveText("播放");
  await button(page, "重設").click();
  await expect(speed(page)).toHaveValue("15");
  await expect(mu(page)).toHaveValue("0.2");
  await open(page, "?s=not-a-share");
  await expect(page.getByTestId("share-status")).toContainText("無法讀取");
  await expect(speed(page)).toHaveValue("15");
});

test("the four quantity pages each show their own controls", async ({ page }) => {
  await open(page);
  await button(page, "認識物理量").click();
  const tab = (name: string) => page.getByRole("group", { name: "物理量" }).getByRole("button", { name, exact: true });
  await expect(slider(page, "向心加速度 a")).toBeVisible();
  await tab("理想車速").click();
  await expect(situation(page)).toHaveAttribute("data-kind", "design");
  await expect(speed(page)).toHaveCount(0);
  await bank(page).fill("35");
  await expect(situation(page)).toHaveAttribute("data-kind", "design");
  await tab("摩擦力方向").click();
  await button(page, "車速設為理想車速 v₀").click();
  await expect(page.getByTestId("friction-value")).toHaveText("0.00 kN");
  await tab("可行速率").click();
  await expect(mu(page)).toBeVisible();
  // the exploration keeps its own experiment
  await button(page, "自由探索").click();
  await expect(bank(page)).toHaveValue("20");
});

test("comparison and analysis open one at a time and Esc returns", async ({ page }) => {
  await open(page);
  await button(page, "大小與關係比較").click();
  await expect(page.getByTestId("cmp-banked").nth(2)).toHaveText("可以");
  await expect(page.getByTestId("cmp-flat").nth(2)).toHaveText("不行");
  await expect(page.getByTestId("cmp-ice").nth(2)).toHaveText("不行");
  await noOverflow(page);
  await page.keyboard.press("Escape");
  await expect(button(page, "大小與關係比較")).toBeFocused();
  await button(page, "圖形與推導分析").click();
  await expect(page.locator(".bank-graph")).toBeVisible();
  await noOverflow(page);
  await button(page, "返回").click();
  await expect(stage(page)).toBeVisible();
});

test("English route and the language link keep the setup @cross-browser", async ({ page }) => {
  await open(page);
  await speed(page).fill("20");
  await page.getByRole("link", { name: "English version" }).click();
  await expect(page).toHaveURL(/\/en\/banked-turn\?s=/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Banked curve");
  await expect(slider(page, "Speed v")).toHaveValue("20");
  await expect(situation(page)).toContainText("Faster than the design speed");
  await page.getByText("Model assumptions, limits and references").click();
  await expect(page.getByTestId("model-version")).toContainText("bank-static-1");
});

for (const scheme of ["light", "dark"] as const) {
  test(`no serious accessibility violations, ${scheme} theme @a11y`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme });
    await open(page);
    const check = async () => {
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
    };
    await check();
    await speed(page).fill("30");
    await button(page, "解說").click();
    await check();
    await button(page, "認識物理量").click();
    await check();
    await button(page, "大小與關係比較").click();
    await check();
    await button(page, "返回").click();
    await button(page, "圖形與推導分析").click();
    await check();
  });
}

test("200% text on phone and desktop widths does not overflow sideways", async ({ page }) => {
  for (const path of [PATH, `/en${PATH}`]) {
    for (const width of [360, 390, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await open(page, "", path);
      await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
      await noOverflow(page);
    }
  }
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page);
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  for (const name of ["大小與關係比較", "圖形與推導分析"]) {
    await button(page, name).click();
    await noOverflow(page);
    await button(page, "返回").click();
  }
});

test("without WebGL the page says so and draws no substitute, while the numbers still work @cross-browser", async ({ page }) => {
  await open(page, "?nowebgl=1");
  await expect(page.getByTestId("stage3d-problem")).toContainText("WebGL");
  await expect(stage(page).locator("canvas")).toHaveCount(0);
  await speed(page).fill("20");
  await expect(situation(page)).toHaveAttribute("data-kind", "friction-down");
});

test("phone: views, locks, speed band and secondary views work by touch without overflow @mobile", async ({ page }) => {
  await open(page);
  await expect(stage(page).locator("canvas")).toBeVisible();
  await noOverflow(page);
  for (const [name, id] of [["俯視", "top"], ["徑向截面", "section"], ["斜視", "oblique"]]) {
    await stage(page).getByRole("button", { name, exact: true }).tap();
    await expect(stage(page)).toHaveAttribute("data-view", id);
  }
  await relation(page, "理想車速").tap();
  await button(page, "固定理想車速 v₀").tap();
  await expect(slider(page, "理想車速 v₀")).toBeDisabled();
  await page.locator(".bank-track").tap();
  await expect(speed(page)).toHaveValue("30");
  await expect(situation(page)).toHaveAttribute("data-kind", "slides-out");
  await button(page, "大小與關係比較").tap();
  await noOverflow(page);
  await button(page, "返回").tap();
});

test("phone: 200% text does not overflow sideways @mobile", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of [PATH, `/en${PATH}`]) {
    await open(page, "", path);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await noOverflow(page);
  }
});

test("review: locked v₀ leaves the angle free, the substitution is true, and the layers and notes are there", async ({ page }) => {
  await open(page);
  await relation(page, "理想車速").click();
  await button(page, "固定理想車速 v₀").click();
  await expect(bank(page)).toBeEnabled();
  expect(Number(await bank(page).getAttribute("min"))).toBeLessThan(6);
  expect(Number(await bank(page).getAttribute("max"))).toBe(45);
  await expect(page.getByTestId("eq-design")).toContainText("× 9.80665 × tan 20.0°");
  await expect(page.getByTestId("scale-note")).toContainText("半徑經過壓縮");
  await expect(stage(page).locator('[data-label="a"]')).toBeHidden();
  await page.getByRole("group", { name: "圖層" }).getByRole("button", { name: "加速度" }).click();
  await expect(stage(page).locator('[data-label="a"]')).toBeVisible();
  await button(page, "圖形與推導分析").click();
  await expect(page.locator(".bank-envelope").first().locator("xpath=..")).toHaveAttribute("clip-path", "url(#bank-plot)");
});

test("review: at r = 300 the car stays on the stage in every view, and a shared design-speed link opens at v₀", async ({ page }) => {
  await open(page);
  await radius(page).fill("300");
  const box = (await stage(page).boundingBox())!;
  for (const view of ["俯視", "斜視", "側視", "跟車", "徑向截面"]) {
    await button(page, view).click();
    await expect.poll(async () => {
      const p = await project(page, "car");
      return p.x > box.x && p.x < box.x + box.width && p.y > box.y && p.y < box.y + box.height;
    }, { message: view }).toBe(true);
  }
  const share = encodeBankShare({ setup: { ...DEFAULT_SETUP, v: 30 }, mode: "concepts", tab: "design", layers: ["forces"] });
  await open(page, `?s=${encodeURIComponent(share)}`);
  await expect(situation(page)).toHaveAttribute("data-kind", "design");
});
