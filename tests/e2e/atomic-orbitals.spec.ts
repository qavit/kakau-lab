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
const total = async (page: Page) => Number(await status(page).getAttribute("data-total"));
const bars = (page: Page) => page.locator("svg rect").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("height")).join());
const toggle = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const shell = (page: Page, n: number) => page.getByRole("button", { name: new RegExp(`^n = ${n} 殼層`) });
/** Whichever selector is on screen: the panel, opening its shell if needed, or the compact one. */
const choose = async (page: Page, id: string) => {
  const compact = page.getByRole("combobox", { name: "軌域" });
  if (await compact.isVisible()) await compact.selectOption(id);
  else {
    const header = shell(page, Number(id[0]));
    if ((await header.getAttribute("aria-expanded")) === "false") await header.click();
    await page.locator(`[data-orbital="${id}"]`).click();
  }
  await settled(page);
};
/** Every visible axis label, in pixels from the top left of the 3D view, with the size of that view. */
const labels = (page: Page) => host(page).evaluate((node) => ({
  width: node.clientWidth, height: node.clientHeight,
  at: (node.dataset.labels ?? "").split(" ").filter(Boolean).map((text) => text.slice(2).split(",").map(Number)),
}));
const status = (page: Page) => page.locator("[data-total]");
const rate = (page: Page, perSecond: string) => page.getByLabel("連續速率").selectOption({ label: `${perSecond} 次／秒` });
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
  await expect(status(page)).toContainText("是 90%");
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
  await shell(page, 1).click();
  await shell(page, 3).click();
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
  await expect(status(page)).toHaveText("1 次獨立的位置取樣");
  for (let i = 0; i < 3; i += 1) await press(page, "加取樣", "+100");
  await expect(host(page)).toHaveAttribute("data-points", "301");
  const inSteps = await bars(page);

  await rate(page, "1,000");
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
  await rate(page, "100");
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
  await rate(page, "10,000");
  await click(page, "連續取樣");
  await expect(status(page)).toHaveText("100,000 次獨立的位置取樣，已達上限");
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
  // The bar measures what is drawn: 26 a₀ spans 1.5 of the 4.3 scene units along the shorter side, times zoom.
  const { bar, length, perBohr } = await host(page).evaluate((node) => {
    const gauge = node.parentElement!.lastElementChild!;
    return {
      bar: gauge.querySelector("i")!.getBoundingClientRect().width, length: parseFloat(gauge.textContent!.replace("比例尺", "")),
      perBohr: ((Math.min(node.clientWidth, node.clientHeight) / 4.3) * 1.5 * 1.2) / 26,
    };
  });
  expect(bar).toBeCloseTo(length * perBohr, 0);
  expect(await camera(page)).toBe(moved);
  await expect(button(page, "尺度", "固定 ±26 a₀")).toHaveAttribute("aria-pressed", "true");
  await click(page, "重設視角");
  await expect.poll(() => camera(page)).toBe(initial);
});

test("focus mode keeps the experiment and selector, and Escape returns", async ({ page }) => {
  await open(page);
  const before = (await host(page).boundingBox())!;
  await click(page, "專注觀察");
  await expect.poll(async () => (await host(page).boundingBox())!.width).toBeGreaterThan(before.width * 1.4);
  await expect(page.getByRole("heading", { name: "離原子核多遠？" })).toBeHidden();
  await expect(page.getByText("氫原子模型（H，Z = 1），單電子系統")).toBeVisible();
  await choose(page, "3dz2");
  await press(page, "加取樣", "+100");
  await expect(host(page)).toHaveAttribute("data-points", "20100");
  await capture(page, "desktop-enlarged");
  // Headless browsers do not map Escape to leaving fullscreen, so leave it as the browser would.
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "離原子核多遠？" })).toBeVisible();
  await expect(toggle(page, "專注觀察")).toBeFocused();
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
    await shell(page, 3).focus();
    await page.keyboard.press("Enter");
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
    await page.getByRole("button", { name: "解說", exact: true }).focus();
    await page.keyboard.press("Enter");
    await scan();
    await page.locator('dt [data-term="mostProbable"]').first().focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "最可能半徑的說明" })).toBeVisible();
    await scan();
    await page.keyboard.press("Escape");
    await page.getByText("模型假設、限制與參考來源").click();
    await scan();
    await page.getByRole("button", { name: "怎麼看這些圖" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "怎麼看這些圖" })).toBeVisible();
    await scan();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "怎麼看這些圖" })).toBeFocused();
  });
}

test("folding panels, shells and charts, focus mode and resizing leave the science untouched", async ({ page }) => {
  await page.addInitScript(() => {
    const counter = window as unknown as { requests: number };
    counter.requests = 0;
    const original = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, ...args: unknown[]) { counter.requests += 1; return (original as (...rest: unknown[]) => void).apply(this, args); };
  });
  const errors = await open(page);
  await choose(page, "3px");
  await press(page, "加取樣", "+100");
  await page.getByRole("checkbox", { name: "波函數符號" }).check();
  await press(page, "尺度", "固定 ±26 a₀");
  await press(page, "視角", "推薦");
  await host(page).focus();
  await page.keyboard.press("+");
  await page.locator(".canvas-host canvas").evaluate((node) => { (node as HTMLElement).dataset.original = "yes"; });
  await expect.poll(async () => (await camera(page))!.endsWith("1.200")).toBe(true);
  const science = async () => ({
    camera: await camera(page), total: await total(page), bars: await bars(page), points: await host(page).getAttribute("data-points"),
    computed: await page.locator("main").getAttribute("data-ms"), requests: await page.evaluate(() => (window as unknown as { requests: number }).requests),
    original: await page.locator(".canvas-host canvas").getAttribute("data-original"),
    orbital: await page.locator('[data-orbital][aria-pressed="true"]').getAttribute("data-orbital"),
    signed: await page.getByRole("checkbox", { name: "波函數符號" }).isChecked(),
    fixed: await button(page, "尺度", "固定 ±26 a₀").getAttribute("aria-pressed"),
  });
  const before = await science();
  expect(before.requests).toBeGreaterThan(0);
  const width = async () => (await host(page).boundingBox())!.width;
  const start = await width();
  const unchanged = async () => {
    // The drawing buffer has the proportions of the view: nothing is stretched after a resize.
    await expect.poll(() => host(page).evaluate((node) => {
      const canvas = node.querySelector("canvas")!;
      return Math.abs(canvas.width / canvas.height - node.clientWidth / node.clientHeight);
    })).toBeLessThan(0.01);
    expect(await science()).toEqual(before);
  };

  await toggle(page, "軌域面板").click();
  await expect.poll(width).toBeGreaterThan(start + 250);
  await unchanged();
  await toggle(page, "分析面板").click();
  await unchanged();
  await toggle(page, "專注觀察").click();
  await unchanged();
  await toggle(page, "軌域面板").click();
  await expect(page.getByRole("navigation", { name: "選擇軌域" })).toBeVisible();
  await toggle(page, "專注觀察").click();
  // The layout from before focus mode is back: both panels closed.
  await expect(toggle(page, "軌域面板")).toHaveAttribute("aria-expanded", "false");
  await toggle(page, "軌域面板").click();
  await toggle(page, "分析面板").click();
  await shell(page, 3).click();
  await click(page, "離原子核多遠？");
  await click(page, "xz 截面：波函數 ψ");
  await unchanged();
  for (const size of [{ width: 820, height: 1180 }, { width: 390, height: 844 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(size);
    await unchanged();
  }
  expect(errors).toEqual([]);
});

test("continuous sampling keeps running while panels fold", async ({ page }) => {
  await open(page);
  await click(page, "連續取樣");
  await toggle(page, "軌域面板").click();
  await toggle(page, "分析面板").click();
  const at = await total(page);
  await expect.poll(() => total(page)).toBeGreaterThan(at + 20);
  await expect(toggle(page, "暫停")).toBeVisible();
});

test("folding controls state what they do, work from the keyboard and keep focus", async ({ page }) => {
  await open(page);
  const controlled = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
  for (const name of ["軌域面板", "分析面板", /^n = 2 殼層/, "離原子核多遠？", /截面：機率密度/]) {
    const control = controlled(name);
    const target = page.locator(`#${await control.getAttribute("aria-controls")}`);
    await control.focus();
    for (const [key, expanded] of [["Enter", "false"], ["Space", "true"]] as const) {
      await page.keyboard.press(key);
      await expect(control).toHaveAttribute("aria-expanded", expanded);
      await expect(control).toBeFocused();
      if (expanded === "true") await expect(target).toBeVisible();
      else await expect(target).toBeHidden();
    }
  }
  // Only the shell of the current orbital starts open; closed, it says which orbital is current.
  await expect(shell(page, 1)).toHaveAttribute("aria-expanded", "false");
  await shell(page, 2).click();
  await expect(shell(page, 2)).toContainText("目前 2px");
  await expect(page.getByRole("heading", { name: "2px 機率點雲" })).toBeVisible();
  // The compact selector reaches every orbital and opens the shell it lands in.
  await toggle(page, "軌域面板").click();
  await expect(page.getByRole("combobox", { name: "軌域" }).locator("option")).toHaveCount(14);
  await choose(page, "3dxy");
  await toggle(page, "軌域面板").click();
  await expect(page.locator('[data-orbital="3dxy"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-orbital="3dxy"]')).toBeVisible();
});

test("axis labels stay inside the view in every layout, direction and zoom", async ({ page }) => {
  await open(page);
  const inside = async (expected?: number) => {
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const { width, height, at } = await labels(page);
    if (expected) expect(at).toHaveLength(expected);
    expect(at.length).toBeGreaterThan(1);
    for (const [x, y] of at) {
      expect(x).toBeGreaterThanOrEqual(12);
      expect(x).toBeLessThanOrEqual(width - 12);
      expect(y).toBeGreaterThanOrEqual(12);
      expect(y).toBeLessThanOrEqual(height - 12);
    }
  };
  const everyView = async () => {
    for (const view of ["推薦", "等角", "xy", "xz", "yz"]) {
      await press(page, "視角", view);
      await inside(/^[xyz]/.test(view) ? 2 : 3);
      await host(page).focus();
      for (let i = 0; i < 6; i += 1) await page.keyboard.press("+");
      await inside();
      await press(page, "視角", "重設視角");
    }
  };
  await everyView();
  await toggle(page, "專注觀察").click();
  await everyView();
  await toggle(page, "專注觀察").click();
  await page.waitForFunction(() => !document.fullscreenElement);
  await page.setViewportSize({ width: 390, height: 844 });
  await everyView();
});

test("the recommended direction is offered, never imposed; wheel zoom redraws; the plane can be hidden", async ({ page }) => {
  await open(page);
  const initial = await camera(page);
  await choose(page, "3dxy");
  expect(await camera(page)).toBe(initial);
  await press(page, "視角", "推薦");
  await expect.poll(() => camera(page)).not.toBe(initial);
  const recommended = await camera(page);
  await choose(page, "2pz");
  expect(await camera(page)).toBe(recommended);
  const box = (await host(page).boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 100);
  // A plain wheel belongs to the page.
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  expect(await camera(page)).toBe(recommended);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -300);
  await page.keyboard.up("Control");
  await expect.poll(async () => Number((await camera(page))!.split(",")[3])).toBeGreaterThan(1);

  const [before, geometries] = [await bars(page), Number(await host(page).getAttribute("data-geometries"))];
  await page.getByRole("checkbox", { name: "顯示 xz 平面" }).uncheck();
  await expect.poll(async () => Number(await host(page).getAttribute("data-geometries"))).toBe(geometries - 1);
  expect(await bars(page)).toBe(before);
});

test("tablet: the 3D view and its main controls come first, the orbital list on request", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await open(page);
  await expect(page.getByRole("navigation", { name: "選擇軌域" })).toBeHidden();
  await expect(toggle(page, "軌域面板")).toHaveAttribute("aria-expanded", "false");
  const box = (await host(page).boundingBox())!;
  expect(box.y).toBeLessThan(400);
  expect(box.y + box.height).toBeLessThan(1180);
  await capture(page, "tablet-820");
  await toggle(page, "軌域面板").click();
  await choose(page, "3dz2");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("without WebGL everything but the 3D view still works", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext as (...args: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith("webgl") ? null : original.call(this, type, ...rest);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto(PATH);
  await settled(page);
  await expect(page.getByRole("alert")).toContainText("沒有可用的 WebGL");
  await expect(page.getByRole("button", { name: "放大" })).toHaveCount(0);
  await expect(button(page, "視角", "xy")).toBeDisabled();
  await choose(page, "3px");
  await click(page, "清空");
  await press(page, "加取樣", "+100");
  await expect(status(page)).toHaveText("100 次獨立的位置取樣");
  await expect(page.getByText("長條是目前 100 次取樣的統計")).toBeVisible();
  await expect(page.getByRole("img", { name: /^3px 在 xz 平面/ })).toBeVisible();
  await capture(page, "no-webgl");
});

test("a lost graphics context is announced, and the same picture comes back", async ({ page }) => {
  await open(page);
  await press(page, "視角", "xz");
  const facing = "0.000,1.000,0.000,1.000";
  await expect.poll(() => camera(page)).toBe(facing);
  await page.locator(".canvas-host canvas").evaluate((node) => {
    const context = (node as HTMLCanvasElement).getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
    (window as unknown as { context: WEBGL_lose_context }).context = context;
    context.loseContext();
  });
  await expect(page.getByRole("alert")).toContainText("暫時中斷");
  await press(page, "加取樣", "+100");
  await page.evaluate(() => (window as unknown as { context: WEBGL_lose_context }).context.restoreContext());
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(host(page)).toHaveAttribute("data-points", "20100");
  expect(await camera(page)).toBe(facing);
});

test("the four sampling states read differently; a failed computation can be retried", async ({ page }) => {
  // No worker, and the arrays of the point cloud cannot be allocated until `broken` is cleared.
  await page.addInitScript(() => {
    const flags = window as unknown as { broken: boolean };
    flags.broken = true;
    Object.defineProperty(window, "Worker", { value: class { constructor() { throw new Error("blocked"); } } });
    window.Int8Array = new Proxy(Int8Array, {
      construct(target, args) {
        if (flags.broken && args[0] === 100000) throw new RangeError("out of memory");
        return Reflect.construct(target, args);
      },
    });
  });
  await page.goto(PATH);
  await expect(status(page)).toHaveAttribute("data-phase", "failed");
  await expect(status(page)).toContainText("計算失敗");
  await expect(page.getByText("計算失敗，沒有可以統計的取樣。")).toBeVisible();
  await expect(page.getByRole("button", { name: "連續取樣" })).toBeDisabled();
  await page.evaluate(() => { (window as unknown as { broken: boolean }).broken = false; });
  await click(page, "重新計算");
  await expect(status(page)).toHaveAttribute("data-phase", "done");
  await expect(host(page)).toHaveAttribute("data-points", "20000");
  await click(page, "清空");
  await expect(status(page)).toHaveText("尚未開始取樣。");
  await click(page, "連續取樣");
  await expect(status(page)).toHaveAttribute("data-phase", "sampling");
});

test("while computing, nothing claims that sampling has not started", async ({ page }) => {
  await page.addInitScript(() => { Worker.prototype.postMessage = () => {}; });
  await page.goto(PATH);
  await expect(status(page)).toHaveText("正在計算取樣位置…");
  await expect(page.getByText("正在計算取樣位置，完成後顯示統計。")).toBeVisible();
  await expect(page.getByText("還沒有取樣。")).toHaveCount(0);
});

test("a shared link opens the same orbital, samples, settings and camera", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = await open(page);
  await choose(page, "3px");
  await click(page, "進階");
  await click(page, "換一組亂數");
  await page.keyboard.press("Escape");
  await settled(page);
  await press(page, "加取樣", "+100");
  await rate(page, "1,000");
  await page.getByRole("checkbox", { name: "波函數符號" }).check();
  await page.getByRole("checkbox", { name: "理論曲線" }).uncheck();
  await page.getByRole("checkbox", { name: "沿 xz 平面剖開" }).check();
  await press(page, "尺度", "固定 ±26 a₀");
  await press(page, "視角", "推薦");
  await click(page, "放大");
  await host(page).focus();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => camera(page)).toBe("-0.214,0.927,-0.309,1.250");
  const state = async (from: Page) => ({
    camera: await camera(from), bars: await bars(from), points: await host(from).getAttribute("data-points"), total: await total(from),
    orbital: await from.locator('[data-orbital][aria-pressed="true"]').getAttribute("data-orbital"), rate: await from.getByLabel("連續速率").inputValue(),
    checks: await from.locator("main input[type=checkbox]").evaluateAll((nodes) => nodes.map((node) => (node as HTMLInputElement).checked)),
    pressed: await from.locator('[role=group] button[aria-pressed="true"]').allTextContents(),
  });
  const before = await state(page);
  await click(page, "分享");
  await expect(page.getByTestId("share-status")).toHaveText(/^已複製分享連結/);
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(page.url());

  const other = await context.newPage();
  await other.goto(link);
  await settled(other);
  await expect(host(other)).toHaveAttribute("data-points", "20100");
  expect(await state(other)).toEqual(before);
  await expect(other.getByTestId("share-status")).toHaveText("");
  expect(errors).toEqual([]);
});

test("an unreadable link says so and shows the defaults", async ({ page }) => {
  await page.goto(`${PATH}?s=not-a-link`);
  await settled(page);
  await expect(page.getByTestId("share-status")).toHaveText("分享連結無法讀取，已改用預設設定。");
  await expect(page.getByRole("heading", { name: "2px 機率點雲" })).toBeVisible();
  await click(page, "重設");
  await expect(page.getByTestId("share-status")).toHaveText("");
});

test("the 3D view and the sampling buttons share the first screen", async ({ page }) => {
  await open(page);
  for (const [width, height] of [[1440, 900], [1366, 768], [1280, 720], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => {
      const [view, sample] = [(await host(page).boundingBox())!, (await page.getByRole("button", { name: "連續取樣" }).boundingBox())!];
      return view.y >= 0 && sample.y >= view.y + view.height && sample.y + sample.height <= height;
    }, `${width}×${height}`).toBe(true);
  }
});

test("terms explain themselves in place, and only on request", async ({ page }) => {
  await open(page);
  await expect(page.locator("[data-term]")).toHaveCount(0);
  await click(page, "解說");
  // Every term on the page, in either view, has an entry.
  for (const view of ["點雲", "等值面"]) {
    await press(page, "顯示", view);
    await settled(page);
    for (const term of await page.locator("[data-term]:visible:not(.layer-drawer *)").all()) {
      await term.click();
      await expect(page.locator(".sx-explain p").first()).not.toBeEmpty();
      await page.keyboard.press("Escape");
      await expect(page.locator(".sx-explain")).toHaveCount(0);
    }
  }
  // A term inside a label explains; it does not switch.
  await expect(page.getByRole("checkbox", { name: "波函數符號" })).not.toBeChecked();
  await click(page, "解說");
  await expect(page.locator("[data-term]")).toHaveCount(0);
});

test("greyscale is not offered, and a stored greyscale choice is explained, keeping the sign colours", async ({ page }) => {
  await open(page);
  await expect(page.getByText("此頁不提供灰階")).toBeHidden();
  await page.getByRole("button", { name: /^外觀/ }).click();
  await expect(page.getByRole("button", { name: "黑白灰階" })).toHaveCount(0);
  await page.evaluate(() => { document.documentElement.dataset.mode = "mono"; });
  await expect(page.getByText("此頁不提供灰階")).toBeVisible();
});

test("evidence captures", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await open(page);
  await capture(page, "desktop-2px-cloud");
  await toggle(page, "軌域面板").click();
  await capture(page, "desktop-left-closed");
  await toggle(page, "分析面板").click();
  await capture(page, "desktop-both-closed");
  await toggle(page, "軌域面板").click();
  await capture(page, "desktop-right-closed");
  await toggle(page, "分析面板").click();
  await click(page, "清空");
  await press(page, "加取樣", "+100");
  await capture(page, "desktop-2px-100-samples");
  await choose(page, "3px");
  await page.getByRole("checkbox", { name: "波函數符號" }).check();
  await press(page, "顯示", "等值面");
  await settled(page);
  await page.getByRole("checkbox", { name: "沿 xz 平面剖開" }).check();
  await capture(page, "desktop-3px-cutaway");
});

for (const [width, height] of [[390, 844], [320, 640]] as const) {
  test(`@mobile ${width}px: fits, 44px targets, shell browsing, touch rotation`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors = await open(page);
    const fits = async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      const small = await page.locator("main button:visible, main label:visible, main select:visible, main summary:visible").evaluateAll((nodes) =>
        nodes.map((node) => [node.textContent, node.getBoundingClientRect()] as const).filter(([, box]) => box.width < 44 || box.height < 44).map(([text]) => text));
      expect(small).toEqual([]);
    };
    await fits();
    await capture(page, `mobile-${width}-2px`);
    // The 3D view starts on the first screen; the list opens under its button, which stays put.
    expect((await host(page).boundingBox())!.y).toBeLessThan(height * 0.8);
    const opener = toggle(page, "軌域面板");
    const top = (await opener.boundingBox())!.y;
    await opener.tap();
    expect((await opener.boundingBox())!.y).toBe(top);
    await shell(page, 3).tap();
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
    await toggle(page, "專注觀察").tap();
    await fits();
    await toggle(page, "專注觀察").tap();
    await expect(page.getByRole("heading", { name: "離原子核多遠？" })).toBeVisible();
    expect(errors).toEqual([]);
  });
}
