import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { evidencePath } from "./evidence";

const PATH = "/chemistry/orbitals";
const ids = ["1s", "2s", "2px", "2py", "2pz", "3s", "3px", "3py", "3pz", "3dz2", "3dxz", "3dyz", "3dx2-y2", "3dxy"];

const settled = (page: Page) => expect(page.locator("main")).toHaveAttribute("data-result", "worker");
const button = (page: Page, group: string, name: string) =>
  page.getByRole("group", { name: group, exact: true }).getByRole("button", { name, exact: true });
const press = (page: Page, group: string, name: string) => button(page, group, name).click();
const click = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const host = (page: Page) => page.locator(".canvas-host");
const camera = (page: Page) => host(page).getAttribute("data-camera");
const total = async (page: Page) => Number(await page.getByRole("status").getAttribute("data-total"));
const bars = (page: Page) => page.locator("svg rect").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("height")).join());
const choose = async (page: Page, id: string) => {
  await page.locator(`[data-orbital="${id}"]`).click();
  await settled(page);
};
const capture = async (page: Page, name: string) => {
  // Two frames, so the scene has drawn the result that was just installed.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const path = evidencePath("atomic-orbitals", `${name}.png`);
  mkdirSync(dirname(path), { recursive: true });
  await page.screenshot({ path, fullPage: true });
};
const open = async (page: Page) => {
  const errors: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.goto(PATH);
  await settled(page);
  return errors;
};

test("@cross-browser first view, sampling, sign, surface and camera work together", async ({ page }) => {
  const errors = await open(page);
  await expect(page.getByRole("heading", { name: "2px 機率點雲" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "波函數符號" })).not.toBeChecked();
  await expect(host(page)).toHaveAttribute("data-points", "20000");
  await choose(page, "3px");
  await press(page, "加取樣", "+1,000");
  await expect(host(page)).toHaveAttribute("data-points", "21000");
  await page.getByRole("checkbox", { name: "波函數符號" }).check();
  await expect(page.getByText("不是電荷，也不是機率的正負")).toBeVisible();
  const before = await camera(page);
  await press(page, "視角", "xy");
  await expect.poll(() => camera(page)).not.toBe(before);
  await press(page, "顯示", "等值面");
  await settled(page);
  await expect(page.getByRole("status")).toContainText("是 90%");
  await expect.poll(async () => Number(await host(page).getAttribute("data-triangles"))).toBeGreaterThan(1000);
  await capture(page, `browser-${test.info().project.name}`);
  expect(errors).toEqual([]);
});

for (const group of [ids.slice(0, 5), ids.slice(5, 10), ids.slice(10)]) test(`renders ${group.join(", ")} as cloud and surface`, async ({ page }) => {
  const errors = await open(page);
  for (const id of group) {
    await choose(page, id);
    await expect(host(page)).toHaveAttribute("data-points", "20000");
    await press(page, "顯示", "等值面");
    await settled(page);
    await expect.poll(async () => Number(await host(page).getAttribute("data-triangles"))).toBeGreaterThan(1000);
    await press(page, "顯示", "點雲");
    await settled(page);
  }
  expect(errors).toEqual([]);
});

test("the selector groups 14 orbitals by shell and subshell", async ({ page }) => {
  await open(page);
  await expect(page.locator("[data-orbital]")).toHaveCount(14);
  for (const [name, size] of [["1s", 1], ["2s", 1], ["2p", 3], ["3s", 1], ["3p", 3], ["3d", 5]] as const) {
    await expect(page.getByRole("group", { name: `${name} 副殼層` }).getByRole("button")).toHaveCount(size);
  }
});

test("sampling: single, batch, continuous, pause, clear, and the same points again", async ({ page }) => {
  const errors = await open(page);
  await click(page, "清空");
  await expect(host(page)).toHaveAttribute("data-samples", "0");
  await expect(page.getByText("還沒有取樣。")).toBeVisible();
  await press(page, "加取樣", "+1");
  await expect(page.getByRole("status")).toHaveText("1 次獨立的位置取樣");
  for (let i = 0; i < 3; i += 1) await press(page, "加取樣", "+100");
  await expect(host(page)).toHaveAttribute("data-points", "301");
  const inSteps = await bars(page);

  await press(page, "連續速率（次／秒）", "1,000");
  await click(page, "連續取樣");
  await expect.poll(() => total(page)).toBeGreaterThan(800);
  await click(page, "暫停");
  const paused = await total(page);
  await page.waitForTimeout(300);
  expect(await total(page)).toBe(paused);
  await expect(host(page)).toHaveAttribute("data-points", String(paused));

  // Clearing replays the same list: 301 again, in a different split, gives the same histogram.
  await click(page, "清空");
  for (let i = 0; i < 3; i += 1) await press(page, "加取樣", "+100");
  await press(page, "加取樣", "+1");
  expect(await bars(page)).toBe(inSteps);
  await click(page, "進階");
  await click(page, "換一組亂數");
  await settled(page);
  await expect.poll(() => bars(page)).not.toBe(inSteps);
  expect(await total(page)).toBe(301);
  expect(errors).toEqual([]);
});

test("the rate is samples per second, and accumulation stops at the limit", async ({ page }) => {
  await open(page);
  await click(page, "清空");
  await press(page, "連續速率（次／秒）", "100");
  await click(page, "連續取樣");
  const measured = await page.evaluate(() => new Promise<number>((resolve) => {
    const read = () => Number(document.querySelector<HTMLElement>("[data-total]")!.dataset.total);
    const [start, from] = [performance.now(), read()];
    setTimeout(() => resolve((read() - from) / ((performance.now() - start) / 1000)), 2000);
  }));
  expect(measured).toBeGreaterThan(75);
  expect(measured).toBeLessThan(115);
  await click(page, "暫停");
  for (let i = 0; i < 9; i += 1) await press(page, "加取樣", "+10,000");
  await press(page, "連續速率（次／秒）", "10,000");
  await click(page, "連續取樣");
  await expect(page.getByRole("status")).toHaveText("100,000 次獨立的位置取樣，已達上限");
  await expect(page.getByRole("button", { name: "連續取樣" })).toBeDisabled();
});

test("sign colouring and view switching leave the samples unchanged", async ({ page }) => {
  await open(page);
  const before = await bars(page);
  const sign = page.getByRole("checkbox", { name: "波函數符號" });
  await sign.check();
  await expect(page.getByRole("heading", { name: "xz 截面：波函數 ψ" })).toBeVisible();
  expect(await bars(page)).toBe(before);
  await press(page, "顯示", "等值面");
  await settled(page);
  await sign.uncheck();
  await press(page, "顯示", "點雲");
  await settled(page);
  expect(await bars(page)).toBe(before);
  await page.getByRole("checkbox", { name: "理論曲線" }).uncheck();
  await expect(page.getByRole("img", { name: /理論曲線已隱藏/ })).toBeVisible();
  expect(await bars(page)).toBe(before);
});

test("camera and scale survive a change of orbital; axis views face their plane; reset restores", async ({ page }) => {
  await open(page);
  const initial = await camera(page);
  for (const [name, facing] of [["xy", "0.000,0.000,-1.000"], ["xz", "0.000,1.000,0.000"], ["yz", "-1.000,0.000,0.000"]]) {
    await press(page, "視角", name);
    await expect.poll(async () => await camera(page)).toBe(`${facing},1.000`);
  }
  await press(page, "尺度", "固定 ±26 a₀");
  await host(page).focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("+");
  await expect.poll(async () => (await camera(page))!.endsWith("1.200")).toBe(true);
  const moved = await camera(page);
  await choose(page, "3dxy");
  await expect(page.getByText("刻度 10 a₀")).toBeVisible();
  expect(await camera(page)).toBe(moved);
  await expect(button(page, "尺度", "固定 ±26 a₀")).toHaveAttribute("aria-pressed", "true");
  await click(page, "重設視角");
  await expect.poll(() => camera(page)).toBe(initial);
});

test("enlarging keeps the experiment and selector, and Escape returns", async ({ page }) => {
  await open(page);
  const before = (await host(page).boundingBox())!;
  await click(page, "放大");
  await expect.poll(async () => (await host(page).boundingBox())!.width).toBeGreaterThan(before.width * 1.4);
  await expect(page.getByRole("heading", { name: "離原子核多遠？" })).toBeHidden();
  await choose(page, "3dz2");
  await press(page, "加取樣", "+100");
  await expect(host(page)).toHaveAttribute("data-points", "20100");
  await capture(page, "desktop-enlarged");
  // Headless browsers do not map Escape to leaving fullscreen, so leave it as the browser would.
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "離原子核多遠？" })).toBeVisible();
});

test("the slice names its nodal plane; automatic follows the orbital and a chosen plane stays", async ({ page }) => {
  await open(page);
  await press(page, "截面", "yz");
  await expect(page.getByText("yz 平面是 2px 的節面")).toBeVisible();
  await choose(page, "3dxy");
  await expect(page.getByRole("heading", { name: "yz 截面：機率密度 |ψ|²" })).toBeVisible();
  await press(page, "截面", "自動");
  await expect(page.getByRole("heading", { name: "xy 截面：機率密度 |ψ|²" })).toBeVisible();
});

test("switching through orbitals, views and sign leaks no GPU objects", async ({ page }) => {
  const errors = await open(page);
  const visit = async () => {
    for (const id of ["1s", "2pz", "3px", "3dz2", "3dxy"]) {
      await choose(page, id);
      await page.getByRole("checkbox", { name: "波函數符號" }).click();
      await press(page, "顯示", "等值面");
      await settled(page);
      await press(page, "顯示", "點雲");
    }
    await choose(page, "1s");
    await expect(host(page)).toHaveAttribute("data-points", "20000");
    return { geometries: await host(page).getAttribute("data-geometries"), textures: await host(page).getAttribute("data-textures") };
  };
  const first = await visit();
  expect(await visit()).toEqual(first);
  expect(errors).toEqual([]);
});

test("rapid switching without waiting ends on the last choice", async ({ page }) => {
  const errors = await open(page);
  await press(page, "顯示", "等值面");
  await page.evaluate((all) => {
    for (let round = 0; round < 3; round += 1) for (const id of all) document.querySelector<HTMLButtonElement>(`[data-orbital="${id}"]`)!.click();
  }, ids);
  await settled(page);
  await expect(page.getByRole("heading", { name: "3dxy 90% 等值面" })).toBeVisible();
  await click(page, "進階");
  await expect(page.getByText("|ψ|² = 1.43×10⁻⁵ a₀⁻³")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(2);
  expect(errors).toEqual([]);
});

test("an idle scene stops drawing and a drag resumes it", async ({ page }) => {
  await page.addInitScript(() => {
    const counter = window as unknown as { draws: number };
    counter.draws = 0;
    const original = WebGL2RenderingContext.prototype.drawArrays;
    WebGL2RenderingContext.prototype.drawArrays = function (...args) { counter.draws += 1; return original.apply(this, args); };
  });
  await open(page);
  const draws = () => page.evaluate(() => (window as unknown as { draws: number }).draws);
  await expect.poll(async () => { const before = await draws(); await page.waitForTimeout(300); return (await draws()) - before; }).toBe(0);
  const idle = await draws();
  const box = (await host(page).boundingBox())!;
  await page.mouse.move(box.x + 200, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x + 260, box.y + 220, { steps: 4 });
  await page.mouse.up();
  await expect.poll(draws).toBeGreaterThan(idle);
});

test("falls back to the main thread when workers are unavailable", async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, "Worker", { value: class { constructor() { throw new Error("blocked"); } } }); });
  await page.goto(PATH);
  await expect(page.locator("main")).toHaveAttribute("data-result", "main");
  await expect(host(page)).toHaveAttribute("data-points", "20000");
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`@a11y ${colorScheme}: no axe violations on the page, drawer and notes; keyboard only`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await open(page);
    const scan = async () => {
      // The shared dialog fades in; contrast is only meaningful once it has.
      await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).include("main").analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
    };
    await scan();
    await page.locator('[data-orbital="3pz"]').focus();
    await page.keyboard.press("Enter");
    await expect(page.locator('[data-orbital="3pz"]')).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("checkbox", { name: "波函數符號" }).focus();
    await page.keyboard.press("Space");
    await settled(page);
    await capture(page, `desktop-3pz-sign-${colorScheme}`);
    await page.getByRole("button", { name: "進階" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "進階設定" })).toBeVisible();
    await scan();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "進階" })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "怎麼看這些圖" })).toBeVisible();
    await scan();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "怎麼看" })).toBeFocused();
  });
}

test("evidence captures", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await open(page);
  await capture(page, "desktop-2px-cloud");
  await click(page, "清空");
  await press(page, "加取樣", "+100");
  await capture(page, "desktop-2px-100-samples");
  await choose(page, "3px");
  await page.getByRole("checkbox", { name: "波函數符號" }).check();
  await press(page, "顯示", "等值面");
  await settled(page);
  await click(page, "進階");
  await page.getByRole("checkbox", { name: "沿截面剖開 3D" }).check();
  await click(page, "關閉圖層");
  await page.waitForTimeout(300);
  await capture(page, "desktop-3px-cutaway");
});

for (const [width, height] of [[390, 844], [320, 640]] as const) {
  test(`@mobile ${width}px: fits, 44px targets, shell browsing, touch rotation`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors = await open(page);
    const fits = async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      const small = await page.locator("main button:visible, main label:visible").evaluateAll((nodes) =>
        nodes.map((node) => [node.textContent, node.getBoundingClientRect()] as const).filter(([, box]) => box.width < 44 || box.height < 44).map(([text]) => text));
      expect(small).toEqual([]);
    };
    await fits();
    await capture(page, `mobile-${width}-2px`);
    // One shell at a time; looking at another shell does not change the orbital.
    await button(page, "殼層", "n = 3").tap();
    await expect(page.locator('[data-orbital="2px"]')).toBeHidden();
    await expect(page.getByRole("heading", { name: "2px 機率點雲" })).toBeVisible();
    await page.locator('[data-orbital="3dz2"]').tap();
    await settled(page);
    await fits();

    await host(page).scrollIntoViewIfNeeded();
    const before = await camera(page);
    const box = (await host(page).boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const at = (dx: number) => [{ x: box.x + box.width / 2 + dx, y: box.y + box.height / 2 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
    for (const dx of [15, 30, 45, 60]) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(dx) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => camera(page)).not.toBe(before);

    await button(page, "加取樣", "+100").tap();
    await expect(host(page)).toHaveAttribute("data-points", "20100");
    await page.getByRole("button", { name: "放大" }).tap();
    await fits();
    await page.getByRole("button", { name: "結束放大" }).tap();
    await expect(page.getByRole("heading", { name: "離原子核多遠？" })).toBeVisible();
    expect(errors).toEqual([]);
  });
}
