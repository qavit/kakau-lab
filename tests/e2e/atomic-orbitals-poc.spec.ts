import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { evidencePath } from "./evidence";

const PATH = "/atomic-orbitals-poc";
const ids = ["1s", "2s", "2px", "2py", "2pz", "3s", "3dz2", "3dxz", "3dyz", "3dx2-y2", "3dxy"];

const settled = (page: Page) => expect(page.locator("main")).toHaveAttribute("data-result", "worker");
const press = (page: Page, group: string, name: string) =>
  page.getByRole("group", { name: group, exact: true }).getByRole("button", { name, exact: true }).click();
const choose = async (page: Page, id: string) => {
  await page.locator(`[data-orbital="${id}"]`).click();
  await settled(page);
};
const capture = async (page: Page, name: string) => {
  // Two frames, so the scene has drawn the result that was just installed.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const path = evidencePath("atomic-orbitals-poc", `${name}.png`);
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

for (const group of [ids.slice(0, 4), ids.slice(4, 8), ids.slice(8)]) test(`renders ${group.join(", ")} as cloud and surface, computed in the worker, with matching readouts`, async ({ page }) => {
  const errors = await open(page);
  const host = page.locator(".canvas-host");
  for (const id of group) {
    await choose(page, id);
    await expect(host).toHaveAttribute("data-points", "20000");
    await press(page, "顯示", "等值面");
    await settled(page);
    await expect(page.getByRole("status")).toContainText("含 90% 機率");
    await expect.poll(async () => Number(await host.getAttribute("data-triangles"))).toBeGreaterThan(1000);
    await press(page, "顯示", "點雲");
    await settled(page);
  }
  expect(errors).toEqual([]);
});

test("the slice names its nodal plane and follows the orbital", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("heading", { name: "xz 截面：機率密度 |ψ|²" })).toBeVisible();
  await press(page, "平面", "yz");
  await expect(page.getByText("yz 平面是 2px 的節面")).toBeVisible();
  await choose(page, "3dxy");
  await expect(page.getByRole("heading", { name: "xy 截面：機率密度 |ψ|²" })).toBeVisible();
  await expect(page.getByText("的節面：ψ 處處為 0")).toHaveCount(0);
});

test("switching through every orbital and view leaks no GPU objects", async ({ page }) => {
  const errors = await open(page);
  const host = page.locator(".canvas-host");
  const visitAll = async () => {
    for (const id of ids) {
      await choose(page, id);
      await press(page, "顯示", "等值面");
      await settled(page);
      await press(page, "顯示", "點雲");
    }
    await choose(page, "1s");
    await expect(host).toHaveAttribute("data-points", "20000");
    return { geometries: await host.getAttribute("data-geometries"), textures: await host.getAttribute("data-textures") };
  };
  const first = await visitAll();
  expect(await visitAll()).toEqual(first);
  expect(errors).toEqual([]);
});

test("rapid switching without waiting ends on the last choice", async ({ page }) => {
  const errors = await open(page);
  await press(page, "顯示", "等值面");
  await page.evaluate((all) => {
    for (let round = 0; round < 3; round += 1) for (const id of all) document.querySelector<HTMLButtonElement>(`[data-orbital="${id}"]`)!.click();
  }, ids);
  await settled(page);
  await expect(page.getByRole("heading", { name: "3dxy 的資料" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("1.43×10⁻⁵");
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
  const box = (await page.locator(".canvas-host").boundingBox())!;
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
  await expect(page.locator(".canvas-host")).toHaveAttribute("data-points", "20000");
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`@a11y ${colorScheme}: no axe violations and the controls work from the keyboard`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await open(page);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).include("main").analyze();
    expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
    await page.locator('[data-orbital="2pz"]').focus();
    await page.keyboard.press("Enter");
    await expect(page.locator('[data-orbital="2pz"]')).toHaveAttribute("aria-pressed", "true");
    await capture(page, `desktop-2pz-cloud-${colorScheme}`);
  });
}

test("evidence captures", async ({ page }) => {
  await open(page);
  await capture(page, "desktop-2px-cloud");
  await choose(page, "3dz2");
  await press(page, "顯示", "等值面");
  await settled(page);
  await press(page, "數值", "ψ");
  await capture(page, "desktop-3dz2-surface");
  await choose(page, "2s");
  await press(page, "剖開", "沿截面剖開");
  await press(page, "色階", "對數");
  await capture(page, "desktop-2s-cutaway-log");
  await choose(page, "3dxy");
  await press(page, "剖開", "完整");
  await press(page, "色階", "線性");
  await capture(page, "desktop-3dxy-surface");
});

for (const [width, height] of [[390, 844], [320, 640]] as const) {
  test(`@mobile ${width}px: no horizontal overflow and 44px targets`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const small = await page.locator("main button").evaluateAll((buttons) =>
      buttons.map((button) => [button.textContent, button.getBoundingClientRect()] as const).filter(([, box]) => box.width < 44 || box.height < 44).map(([text]) => text));
    expect(small).toEqual([]);
    await capture(page, `mobile-${width}-2px`);
  });
}
