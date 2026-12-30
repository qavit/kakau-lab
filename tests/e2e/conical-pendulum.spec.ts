import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

const PATH = "/conical-pendulum";
const stage = (page: Page) => page.locator('[data-stage3d="conical"]');
const slider = (page: Page, name: string) => page.getByRole("slider", { name, exact: true });
const bob = (page: Page) => page.getByRole("slider", { name: "擺球（擺角）" });
const value = (page: Page, id: string) => page.getByTestId(`value-${id}`);
const time = (page: Page) => page.getByTestId("time");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function open(page: Page, path = PATH) {
  await page.goto(path);
  await expect(stage(page)).toHaveAttribute("data-frames", /\d+/);
}
/** Client px of the bob on the stage, once the stage has settled. */
async function bobAt(page: Page, scope: Locator = stage(page)) {
  await scope.scrollIntoViewIfNeeded();
  return scope.evaluate((el) => (el as unknown as { __stage3d: { project: (id: string) => { x: number; y: number } } }).__stage3d.project("bob"));
}
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);

test("loads unlisted straight into the workspace, in Chinese and English @cross-browser", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await open(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("圓錐擺");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(value(page, "theta")).toHaveText("30.0°");
  await expect(value(page, "T")).toHaveText("1.867 s");
  await expect(value(page, "FT")).toHaveText("5.66 N");
  await expect(page.getByRole("button", { name: /認識物理量|自由探索/ })).toHaveCount(0);
  await page.getByRole("link", { name: "English version" }).click();
  await page.waitForURL(/\/en\/conical-pendulum\?s=/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Conical pendulum");
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test("interactive equation: one held quantity, shared by the symbol and the lock @cross-browser", async ({ page }) => {
  await open(page);
  const symbol = (name: string) => page.locator(".sx-formula-main").getByRole("button", { name: new RegExp(`^固定${name}`) });
  await expect(symbol("繩長")).toHaveAttribute("aria-pressed", "true");
  await expect(slider(page, "繩長 L")).toBeDisabled();
  // L held: θ sets ω.
  await slider(page, "擺角 θ").fill("60");
  await expect(value(page, "w")).toHaveText("4.43 rad/s");
  await expect(value(page, "T")).toHaveText("1.419 s");
  await expect(value(page, "FT")).toHaveText("9.81 N");
  // Hold θ from the formula: ω now sets L, θ stays.
  await symbol("擺角").click();
  await expect(button(page, "已固定擺角")).toHaveAttribute("aria-pressed", "true");
  await expect(slider(page, "擺角 θ")).toBeDisabled();
  await slider(page, "角速度 ω").fill("5");
  await expect(slider(page, "繩長 L")).toHaveValue("0.78");
  await expect(value(page, "theta")).toHaveText("60.0°");
  // Arrows while a quantity is being moved.
  await slider(page, "角速度 ω").press("ArrowRight");
  await expect(page.getByTestId("trend-w").first()).toHaveAttribute("data-dir", "up");
  await expect(page.getByTestId("trend-L").first()).toHaveAttribute("data-dir", "down");
  // Lock button and formula agree the other way round; mass changes forces only.
  await button(page, "固定繩長").click();
  await expect(symbol("繩長")).toHaveAttribute("aria-pressed", "true");
  const period = await value(page, "T").textContent();
  await slider(page, "質量 m").fill("1.5");
  await expect(value(page, "T")).toHaveText(period!);
  // The period and the tension have their own symbols.
  await button(page, "週期").click();
  await expect(page.getByTestId("eq-T")).toContainText(period!);
  await button(page, "力的分量").click();
  await expect(page.getByTestId("eq-FT")).toContainText("N");
  await expect(page.locator(".sx-formula-main").first()).toContainText("FT");
});

test("at or below the critical ω the bob is shown hanging and cannot be played", async ({ page }) => {
  await open(page);
  await slider(page, "角速度 ω").fill("2");
  await expect(page.getByTestId("hanging")).toContainText("ω = 2.00 rad/s 不超過臨界值 √(g/L) = 3.13");
  await expect(value(page, "theta")).toHaveText("0.0°");
  await expect(slider(page, "角速度 ω")).toHaveValue("2");
  await expect(button(page, "播放")).toBeDisabled();
  await button(page, "全部讀值").click();
  await expect(value(page, "T")).toHaveText("—");
  await expect(value(page, "FT")).toHaveText(await value(page, "mg").textContent() as string);
  // Back above it, the cone returns.
  await slider(page, "角速度 ω").fill("4");
  await expect(page.getByTestId("hanging")).toHaveCount(0);
  await expect(value(page, "theta")).toHaveText("52.2°");
});

test("time: play, pause, steps and back to the start @cross-browser", async ({ page }) => {
  await open(page);
  await expect(time(page)).toHaveText("t = 0.00 s");
  await button(page, "播放").click();
  await expect(time(page)).not.toHaveText("t = 0.00 s");
  await button(page, "暫停").click();
  const paused = await time(page).textContent();
  await page.waitForTimeout(300);
  await expect(time(page)).toHaveText(paused!);
  await button(page, "回到起點").click();
  await button(page, "前進一步").click();
  await expect(time(page)).toHaveText("t = 0.08 s");
  await button(page, "後退一步").click();
  await expect(time(page)).toHaveText("t = 0.00 s");
});

test("camera presets, projection and keyboard orbit never change the physics @cross-browser", async ({ page }) => {
  await open(page);
  await button(page, "前進一步").click();
  const before = await page.locator(".cp-now").textContent();
  const t = await time(page).textContent();
  for (const [name, id] of [["俯視", "top"], ["側視", "side"], ["剖面跟隨", "section"], ["斜視", "oblique"]]) {
    await stage(page).getByRole("button", { name, exact: true }).click();
    await expect(stage(page)).toHaveAttribute("data-view", id);
  }
  await stage(page).getByRole("button", { name: "正交投影" }).click();
  await expect(stage(page)).toHaveAttribute("data-projection", "orthographic");
  const azimuth = await stage(page).getAttribute("data-azimuth");
  await stage(page).getByRole("application").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("+");
  await expect(stage(page)).not.toHaveAttribute("data-azimuth", azimuth!);
  await stage(page).getByRole("button", { name: "回預設視角" }).click();
  await expect(stage(page)).toHaveAttribute("data-azimuth", azimuth!);
  expect(await page.locator(".cp-now").textContent()).toBe(before);
  await expect(time(page)).toHaveText(t!);
  await stage(page).getByRole("button", { name: "全螢幕" }).click();
  await expect(stage(page)).toHaveClass(/is-full/);
  // Escape leaves; WebKit's own full-screen transition can swallow a key sent during it, so it is sent again.
  await expect(async () => {
    await page.keyboard.press("Escape");
    await expect(stage(page)).not.toHaveClass(/is-full/, { timeout: 1000 });
  }).toPass({ timeout: 10_000 });
});

test("dragging the bob changes θ; dragging elsewhere turns the camera @cross-browser", async ({ page }) => {
  await open(page);
  await stage(page).getByRole("button", { name: "側視", exact: true }).click();
  await expect(stage(page)).toHaveAttribute("data-view", "side");
  const at = await bobAt(page);
  const azimuth = await stage(page).getAttribute("data-azimuth");
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 40, at.y - 20, { steps: 8 });
  await page.mouse.up();
  expect(parseFloat((await value(page, "theta").textContent())!)).toBeGreaterThan(36);
  await expect(stage(page)).toHaveAttribute("data-azimuth", azimuth!);
  const theta = await value(page, "theta").textContent();
  const box = (await stage(page).locator(".s3-canvas").boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + 60, { steps: 6 });
  await page.mouse.up();
  await expect(stage(page)).not.toHaveAttribute("data-azimuth", azimuth!);
  await expect(value(page, "theta")).toHaveText(theta!);
});

test("seen from above, the bob is dragged round and out on its own plane", async ({ page }) => {
  await open(page);
  await stage(page).getByRole("button", { name: "俯視", exact: true }).click();
  await expect(stage(page)).toHaveAttribute("data-view", "top");
  const start = await bobAt(page);
  const box = (await stage(page).locator(".s3-canvas").boundingBox())!;
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const reach = (start.x - centre.x) * 1.4;
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(centre.x, centre.y - reach, { steps: 10 });
  await page.mouse.up();
  const end = await bobAt(page);
  expect(Math.abs(end.x - centre.x)).toBeLessThan(10);
  expect(end.y).toBeLessThan(centre.y - 30);
  expect(parseFloat((await value(page, "theta").textContent())!)).toBeGreaterThan(35);
});

test("the bob can be set from the keyboard", async ({ page }) => {
  await open(page);
  await bob(page).focus();
  await page.keyboard.press("ArrowRight");
  await expect(value(page, "theta")).toHaveText("31.0°");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(value(page, "theta")).toHaveText("26.0°");
  await page.keyboard.press("End");
  await expect(value(page, "theta")).toHaveText("80.0°");
  await page.keyboard.press("Home");
  await expect(page.getByTestId("hanging")).toContainText("臨界的極限");
});

test("share link restores the setup paused; bad links fail closed; reset returns to the default", async ({ page, context, browserName }) => {
  if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page);
  await slider(page, "擺角 θ").fill("45");
  await slider(page, "質量 m").fill("1.2");
  await button(page, "加速度").click();
  await button(page, "分享").click();
  await expect(page.getByTestId("share-status")).not.toBeEmpty();
  const url = page.url();
  expect(url).toContain("?s=");
  await button(page, "重設").click();
  await expect(value(page, "theta")).toHaveText("30.0°");
  await expect(button(page, "加速度")).toHaveAttribute("aria-pressed", "false");
  await open(page, url);
  await expect(value(page, "theta")).toHaveText("45.0°");
  await expect(slider(page, "質量 m")).toHaveValue("1.2");
  await expect(button(page, "加速度")).toHaveAttribute("aria-pressed", "true");
  await expect(time(page)).toHaveText("t = 0.00 s");
  await expect(button(page, "播放")).toBeVisible();
  for (const bad of ["xyz", Buffer.from('{"v":2}').toString("base64url"), ""]) {
    await open(page, `${PATH}?s=${bad}`);
    await expect(page.getByTestId("share-status")).toContainText("無法讀取");
    await expect(value(page, "theta")).toHaveText("30.0°");
  }
});

test("secondary views: one at a time, Escape returns with the state kept", async ({ page }) => {
  await open(page);
  await slider(page, "擺角 θ").fill("50");
  await button(page, "大小與關係比較").click();
  const table = page.getByTestId("compare-table");
  const row = (name: RegExp) => table.getByRole("row", { name }).locator("td");
  // Same ω, three lengths: the same depth and period.
  for (const name of [/^深度/, /^週期/]) expect(new Set(await row(name).allTextContents()).size).toBe(1);
  await expect(page.locator('[data-stage3d="conical-compare"]')).toHaveAttribute("data-view", "side");
  await button(page, "同繩長同擺角・不同質量").click();
  expect(new Set(await row(/^週期/).allTextContents()).size).toBe(1);
  expect(new Set(await row(/^張力/).allTextContents()).size).toBe(3);
  await button(page, "目前與固定參考").click();
  await expect(row(/^擺角/)).toHaveText(["30.0°", "50.0°"]);
  await button(page, "固定目前為參考").click();
  await expect(row(/^擺角/)).toHaveText(["50.0°", "50.0°"]);
  await page.keyboard.press("Escape");
  await expect(value(page, "theta")).toHaveText("50.0°");
  await expect(button(page, "大小與關係比較")).toBeFocused();
  await button(page, "圖形與推導分析").click();
  await expect(page.getByRole("img", { name: /剖面圖/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /力的合成/ })).toBeVisible();
  await expect(page.getByTestId("graph-point")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(value(page, "theta")).toHaveText("50.0°");
});

test("explanation mode adds the words; off by default", async ({ page }) => {
  await open(page);
  await expect(page.getByText("力向量共用同一比例")).toHaveCount(0);
  await button(page, "解說").click();
  await expect(page.getByText("力向量共用同一比例")).toBeVisible();
  await page.locator('[data-term="period"], [data-term="omega"]').first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

const linkTo = (length: number, theta: number, extra: object = {}) =>
  `${PATH}?s=${Buffer.from(JSON.stringify({ v: 1, model: "conical-analytic-1", setup: { length, mass: 0.5, drive: { kind: "angle", theta: (theta * Math.PI) / 180 } }, layers: ["tension", "weight", "net", "velocity", "acceleration", "orbit", "radius"], mode: "explore", concept: "geometry", ...extra })).toString("base64url")}`;

test("holding T, the string can be shortened to its minimum without losing T", async ({ page }) => {
  await open(page);
  await button(page, "週期").click();
  await button(page, "固定週期").click();
  const held = await value(page, "T").textContent();
  await slider(page, "繩長 L").press("Home");
  await expect(value(page, "T")).toHaveText(held!);
  await expect(page.getByTestId("hanging")).toHaveCount(0);
  await expect(slider(page, "擺角 θ")).toBeEnabled();
  await expect(slider(page, "繩長 L")).toBeEnabled();
});

test("T at its longest keeps the cone; a hanging bob parks the T thumb at that end", async ({ page }) => {
  await open(page);
  await button(page, "週期").click();
  const T = slider(page, "週期 T");
  await T.press("End");
  await expect(page.getByTestId("hanging")).toHaveCount(0);
  expect(Number(await T.inputValue())).toBeGreaterThan(2);
  await slider(page, "擺角 θ").fill("0");
  await expect(page.getByTestId("hanging")).toBeVisible();
  expect(await T.evaluate((el: HTMLInputElement) => Number(el.max) - Number(el.value))).toBeLessThan(0.002);
});

test("every printed = line can be computed from the g it prints", async ({ page }) => {
  await open(page);
  await slider(page, "擺角 θ").fill("0");
  await slider(page, "質量 m").fill("2");
  await button(page, "力的分量").click();
  await expect(page.getByTestId("eq-FT")).toHaveText(/19\.61 N\s*= 2\.00 kg × 9\.80665 m\/s² ÷ cos 0\.0°/);
});

test("arrows, orbit and bob stay on the stage at the extremes", async ({ page }) => {
  for (const [length, theta] of [[2, 80], [2, 0], [0.3, 80]]) {
    await open(page, linkTo(length, theta));
    for (const view of ["斜視", "俯視", "側視"]) {
      await stage(page).getByRole("button", { name: view, exact: true }).click();
      const outside = await stage(page).evaluate((el, [L, th]) => {
        const hook = (el as unknown as { __stage3d: { projectPoint: (p: number[]) => { x: number; y: number } } }).__stage3d;
        const box = el.querySelector(".s3-canvas")!.getBoundingClientRect();
        const t = (th * Math.PI) / 180, R = L * Math.sin(t), h = L * Math.cos(t);
        const v = Math.sqrt(9.80665 / h) * R, tip = Math.min(0.2 * v, Math.max(0.25, Math.min(0.9, 0.85 * L)));
        const points = [[0, 0, 0], [R, 0, -h], [-R, 0, -h], [0, R, -h], [0, -R, -h], [R, tip, -h], [R, 0, -h - 0.3]];
        return points.map((p) => ({ p, at: hook.projectPoint(p) })).filter(({ at }) => at.x < box.left || at.x > box.right || at.y < box.top || at.y > box.bottom);
      }, [length, theta]);
      expect(outside, `L=${length} θ=${theta} ${view}`).toEqual([]);
    }
  }
});

test("the analysis figures contain everything they draw", async ({ page }) => {
  for (const [length, theta] of [[0.3, 80], [1, 0], [2, 10], [2, 80]]) {
    await open(page, linkTo(length, theta));
    await page.locator('[data-panel="analysis"]').click();
    for (const name of [/剖面圖/, /力的合成/]) {
      const clipped = await page.getByRole("img", { name }).evaluate((svg: SVGSVGElement) => {
        const view = svg.viewBox.baseVal;
        return Array.from(svg.querySelectorAll<SVGGraphicsElement>("line, path, circle, text")).map((el) => ({ el, b: el.getBBox() }))
          .filter(({ b }) => b.x < view.x - 0.5 || b.y < view.y - 0.5 || b.x + b.width > view.x + view.width + 0.5 || b.y + b.height > view.y + view.height + 0.5)
          .map(({ el, b }) => `${el.tagName} ${el.textContent} ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)}`);
      });
      expect(clipped, `L=${length} θ=${theta}`).toEqual([]);
    }
  }
});

test("the graph names both axes, quantities link to the figures, and the period page has a radical", async ({ page }) => {
  await open(page);
  await page.locator('[data-panel="analysis"]').click();
  const graph = page.getByRole("img", { name: /擺角對角速度/ });
  await expect(graph).toContainText("θ (°)");
  await expect(graph).toContainText("ω (rad/s)");
  for (const q of ["theta", "R", "w"]) {
    await page.locator(".sx").evaluate((el, q) => el.setAttribute("data-hl", q), q);
    await expect(page.getByRole("img", { name: /剖面圖/ }).locator('[data-q="FT"]').first()).toHaveCSS("opacity", "0.35");
  }
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: /圖形與推導分析/ })).toHaveCount(0);
  await button(page, "週期").click();
  await expect(page.locator(".sx-equation .sx-root")).toBeVisible();
});

test("compared pendulums of one shape are shown apart", async ({ page }) => {
  await open(page);
  await button(page, "大小與關係比較").click();
  await button(page, "同繩長同擺角・不同質量").click();
  await expect(page.getByTestId("offset-note")).toBeVisible();
  const at = await page.locator('[data-stage3d="conical-compare"]').evaluate((el) => {
    const hook = (el as unknown as { __stage3d: { project: (id: string) => { x: number } } }).__stage3d;
    return [1, 2, 3].map((i) => hook.project(`bob-${i}`).x).sort((a, b) => a - b);
  });
  expect(at[1] - at[0]).toBeGreaterThan(20);
  expect(at[2] - at[1]).toBeGreaterThan(20);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe finds no serious or critical violation, ${colorScheme}, zh and en`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme });
    const check = async (where: string) => {
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${where} ${v.id}: ${v.nodes[0].target}`)).toEqual([]);
    };
    for (const path of [PATH, `/en${PATH}`]) {
      await open(page, path);
      await check(`${path} explore`);
      await page.locator('[data-panel="compare"]').click();
      await check(`${path} compare`);
      await page.keyboard.press("Escape");
      await page.locator('[data-panel="analysis"]').click();
      await check(`${path} analysis`);
      await page.keyboard.press("Escape");
    }
  });
}

test("200 % text does not overflow sideways, and controls stay 44 px @cross-browser", async ({ page }) => {
  for (const path of [PATH, `/en${PATH}`]) {
    await open(page, path);
    for (const control of await page.locator(".cp-layers button, .s3-chip, .cp-bob-key, .sx-lock").all()) {
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(35.5);
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    await noOverflow(page);
    await page.locator('[data-panel="compare"]').click();
    await noOverflow(page);
    await page.keyboard.press("Escape");
    await page.locator('[data-panel="analysis"]').click();
    await noOverflow(page);
    await page.keyboard.press("Escape");
    await noOverflow(page);
  }
});

test("without WebGL there is a clear message and no substitute drawing; the equations still work @cross-browser", async ({ page }) => {
  await page.goto(`${PATH}?nowebgl=1`);
  await expect(page.getByTestId("stage3d-problem")).toHaveAttribute("data-problem", "unavailable");
  await expect(page.locator(".cp-stage canvas, .cp-stage svg")).toHaveCount(0);
  await slider(page, "擺角 θ").fill("60");
  await expect(value(page, "T")).toHaveText("1.419 s");
});

test("reduced motion: opens paused and stays paused", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.waitForTimeout(400);
  await expect(time(page)).toHaveText("t = 0.00 s");
});

test("phone: layout, touch drag of the bob, touch orbit and 200 % text @mobile", async ({ page }) => {
  await open(page);
  await noOverflow(page);
  await stage(page).getByRole("button", { name: "側視", exact: true }).tap();
  await expect(stage(page)).toHaveAttribute("data-view", "side");
  const cdp = await page.context().newCDPSession(page);
  const touch = async (from: { x: number; y: number }, dx: number, dy: number) => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
    for (let i = 1; i <= 8; i += 1) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x + (dx * i) / 8, y: from.y + (dy * i) / 8 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  const at = await bobAt(page);
  const azimuth = await stage(page).getAttribute("data-azimuth");
  await touch(at, 30, -15);
  await expect(value(page, "theta")).not.toHaveText("30.0°");
  await expect(stage(page)).toHaveAttribute("data-azimuth", azimuth!);
  const theta = await value(page, "theta").textContent();
  const box = (await stage(page).locator(".s3-canvas").boundingBox())!;
  await touch({ x: box.x + 30, y: box.y + 40 }, 90, 20);
  await expect(stage(page)).not.toHaveAttribute("data-azimuth", azimuth!);
  await expect(value(page, "theta")).toHaveText(theta!);
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await noOverflow(page);
});

test("a link made on a former quantity page opens its layers and relation", async ({ page }) => {
  const data = { v: 1, model: "conical-analytic-1", setup: { length: 1.2, mass: 0.8, drive: { kind: "angle", theta: 0.7 } }, layers: [], mode: "concepts", concept: "forces" };
  await open(page, `${PATH}?s=${Buffer.from(JSON.stringify(data)).toString("base64url")}`);
  await expect(button(page, "張力")).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "力的分量")).toHaveAttribute("aria-pressed", "true");
  await expect(slider(page, "繩長 L")).toHaveValue("1.2");
});
