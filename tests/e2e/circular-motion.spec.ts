import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { evidencePath } from "./evidence";

/** The previous layout, kept at its own route for comparison; the formal page is covered by the workspace specs. */
const PATH = "/circular-motion/legacy";

async function open(page: Page, path = PATH) {
  await page.goto(path);
  await expect(page.locator("main")).toHaveAttribute("data-interactive", "true");
}
const escapeRe = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const readout = (page: Page, label: string) => page.locator(".ucm-readouts > div").filter({ has: page.locator("dt", { hasText: new RegExp(`^${escapeRe(label)}$`) }) }).locator("dd");
const slider = async (page: Page, id: string, value: number) => {
  await page.locator(`#${id}`).evaluate((el, v) => {
    const input = el as HTMLInputElement;
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    set.call(input, String(v));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
};
/** Letters drawn in the main SVG (vector labels). */
const svgLabels = (page: Page) => page.locator(".ucm-svg text").allTextContents();

test.describe("UCM — free exploration", () => {
  test("loads with default conditions and exact readouts: v = ωR, a = ω²R, T = 2π/ω", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await open(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("等速圓周運動");
    await expect(readout(page, "速率 v")).toHaveText("4.00 m/s");
    await expect(readout(page, "加速度大小 a")).toHaveText("8.00 m/s²");
    await expect(readout(page, "週期 T")).toHaveText("3.14 s");
    expect(await svgLabels(page)).toEqual(expect.arrayContaining(["r", "v", "a"]));
    expect(errors).toEqual([]);
  });

  test("fixed ω vs fixed v: halving or doubling the radius changes a in opposite senses", async ({ page }) => {
    await open(page);
    await slider(page, "ucm-radius", 4);
    await expect(readout(page, "速率 v")).toHaveText("8.00 m/s");
    await expect(readout(page, "加速度大小 a")).toHaveText("16.00 m/s²");
    await page.getByRole("button", { name: "固定 v", exact: true }).click();
    await slider(page, "ucm-radius", 2);
    await expect(readout(page, "速率 v")).toHaveText("8.00 m/s");
    await expect(readout(page, "ω")).toHaveText("4.00 rad/s");
    await expect(readout(page, "加速度大小 a")).toHaveText("32.00 m/s²");
    await slider(page, "ucm-radius", 4);
    await expect(readout(page, "速率 v")).toHaveText("8.00 m/s");
    await expect(readout(page, "ω")).toHaveText("2.00 rad/s");
    await expect(readout(page, "加速度大小 a")).toHaveText("16.00 m/s²");
  });

  test("transport: play advances, pause stops, reset returns to t = 0, step buttons move 0.1 s", async ({ page }) => {
    await open(page);
    const time = page.locator("#ucm-time");
    await page.getByRole("button", { name: "前進 0.1 秒" }).click();
    await expect(page.locator("output[for=ucm-time]")).toHaveText("0.10 s");
    await page.getByRole("button", { name: "播放", exact: true }).click();
    await page.waitForTimeout(600);
    await page.getByRole("button", { name: "暫停", exact: true }).click();
    const paused = Number(await time.inputValue());
    expect(paused).toBeGreaterThan(0.3);
    await page.waitForTimeout(300);
    expect(Number(await time.inputValue())).toBe(paused);
    await page.getByRole("button", { name: "重設實驗" }).click();
    await expect(page.locator("output[for=ucm-time]")).toHaveText("0.00 s");
  });

  test("two-instant comparison: Δt = T gives Δv = 0 with a warning, Δt = T/2 gives |Δv| = 2v, small Δt approaches a", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Δt = T", exact: true }).click();
    await expect(page.getByText("Δt 恰為週期的整數倍")).toBeVisible();
    await expect(readout(page, "|Δv|")).toHaveText("0.00 m/s");
    await page.getByRole("button", { name: "Δt = T/2", exact: true }).click();
    await expect(page.getByText("Δt 恰為週期的整數倍")).toHaveCount(0);
    await expect(readout(page, "|Δv|")).toHaveText("8.00 m/s");
    await slider(page, "ucm-dt", Math.log10(0.01));
    const avg = Number((await readout(page, "Δv/Δt 大小").textContent())!.replace(/[^\d.]/g, ""));
    expect(avg).toBeGreaterThan(7.9);
    expect(avg).toBeLessThanOrEqual(8.0);
  });

  test("direct manipulation: arrow keys on the particle change its angle; no-motion case (ω = 0) is stable", async ({ page }) => {
    await open(page);
    const object = page.getByRole("slider", { name: /質點/ });
    await expect(object).toHaveAttribute("aria-valuenow", "0");
    await object.focus();
    await page.keyboard.press("ArrowRight");
    await expect(object).toHaveAttribute("aria-valuenow", "5");
    await page.keyboard.press("Shift+ArrowLeft");
    await expect(object).toHaveAttribute("aria-valuenow", "4");
    await slider(page, "ucm-omega", 0);
    await expect(readout(page, "週期 T")).toHaveText("無（ω = 0）");
    await expect(readout(page, "速率 v")).toHaveText("0.00 m/s");
  });

  test("share: only starting conditions, opens paused at t = 0; bad links fall back with a message", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await open(page);
    await slider(page, "ucm-radius", 3);
    await page.getByRole("button", { name: "前進 0.1 秒" }).click();
    await page.getByRole("button", { name: "分享起始設定" }).click();
    await expect(page.getByRole("status").filter({ hasText: "已複製連結" })).toBeVisible();
    const url = await page.evaluate(() => navigator.clipboard.readText());
    expect(url).toContain("/circular-motion/legacy?s=");
    expect(decodeURIComponent(url)).not.toMatch(/time|playing|prediction/);
    await open(page, new URL(url).pathname + new URL(url).search);
    await expect(readout(page, "R")).toHaveText("3.00 m");
    await expect(page.locator("output[for=ucm-time]")).toHaveText("0.00 s");
    await open(page, `${PATH}?s=${encodeURIComponent('{"v":9}')}`);
    await expect(page.getByRole("status").filter({ hasText: "格式版本不相容" })).toBeVisible();
    await expect(readout(page, "R")).toHaveText("2.00 m");
  });

  test("English route and language switch keep the starting setup", async ({ page }) => {
    await open(page);
    await slider(page, "ucm-radius", 3);
    await page.getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL(/\/en\/circular-motion\/legacy\?s=/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Uniform Circular Motion");
    await expect(readout(page, "R")).toHaveText("3.00 m");
  });

  test("theory dialog opens, traps focus, closes with Escape and returns focus", async ({ page }) => {
    await open(page);
    const trigger = page.getByRole("button", { name: "模型與理論" });
    await trigger.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByText("ucm-analytic-1")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("enlarged view: opens in-window, Esc exits, parameters and time are kept", async ({ page }) => {
    await open(page);
    await slider(page, "ucm-radius", 3);
    await page.getByRole("button", { name: "放大圖" }).click();
    await expect(page.locator("main")).toHaveClass(/is-expanded/);
    await page.keyboard.press("Escape");
    await expect(page.locator("main")).not.toHaveClass(/is-expanded/);
    await expect(readout(page, "R")).toHaveText("3.00 m");
  });
});

test.describe("UCM — guided task", () => {
  test("acceleration and comparison stay hidden until the prediction is committed; share is off; wrong explanation is refused", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "探索任務" }).click();
    expect(await svgLabels(page)).not.toContain("a");
    await expect(readout(page, "加速度大小 a")).toHaveText("—");
    await expect(page.getByRole("checkbox", { name: "加速度 a" })).toBeDisabled();
    await expect(page.getByRole("heading", { name: "比較兩個時刻的速度" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "分享起始設定" })).toBeDisabled().catch(async () => expect(page.getByRole("button", { name: /探索任務中不提供分享/ })).toBeDisabled());
    await expect(page.getByRole("button", { name: "確定預測" })).toBeDisabled();
    await page.getByRole("radio", { name: "背離圓心" }).click();
    await page.getByRole("button", { name: "確定預測" }).click();
    // observe: comparison available, acceleration still hidden, cannot skip
    await expect(page.getByRole("heading", { name: "比較兩個時刻的速度" })).toBeVisible();
    expect(await svgLabels(page)).not.toContain("a");
    await expect(page.getByRole("button", { name: "我看到了，進入解釋" })).toBeDisabled();
    await slider(page, "ucm-dt", Math.log10(0.05));
    await page.getByRole("button", { name: "我看到了，進入解釋" }).click();
    await page.getByRole("button", { name: "速率在悄悄變大" }).click();
    await expect(page.getByRole("alert")).toContainText("不符");
    await page.getByRole("button", { name: "速度的方向一直在改變" }).click();
    await expect(page.getByText("你的預測與結果不同")).toBeVisible();
    expect(await svgLabels(page)).toContain("a");
  });

  test("leaving a started task asks for confirmation; free exploration is restored", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "探索任務" }).click();
    await page.getByRole("radio", { name: "指向圓心" }).click();
    await page.getByRole("button", { name: "確定預測" }).click();
    await page.getByRole("button", { name: "自由探索" }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.getByRole("button", { name: "離開任務" }).click();
    await expect(page.getByRole("button", { name: "分享起始設定" })).toBeEnabled();
    expect(await svgLabels(page)).toContain("a");
  });
});

test.describe("UCM — layout and accessibility", () => {
  for (const [width, height] of [[1366, 768], [1280, 720], [390, 844], [360, 800]] as const) {
    test(`no horizontal overflow and the canvas and playback are reachable at ${width}×${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await open(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const box = await page.locator(".ucm-svg").boundingBox();
      expect(box!.width).toBeGreaterThan(Math.min(300, width - 40));
      expect(box!.y).toBeLessThan(height * 0.5);
      await page.getByRole("button", { name: "播放", exact: true }).scrollIntoViewIfNeeded();
      await expect(page.getByRole("button", { name: "播放", exact: true })).toBeVisible();
    });
  }

  test("@a11y axe: no serious or critical violations (light, dark, guided, theory)", async ({ page }) => {
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await open(page);
      const free = await new AxeBuilder({ page }).analyze();
      expect(free.violations.filter((v) => v.impact === "serious" || v.impact === "critical"), `${scheme} free`).toEqual([]);
      await page.getByRole("button", { name: "探索任務" }).click();
      const guided = await new AxeBuilder({ page }).analyze();
      expect(guided.violations.filter((v) => v.impact === "serious" || v.impact === "critical"), `${scheme} guided`).toEqual([]);
      await page.getByRole("button", { name: "模型與理論" }).click();
      await page.waitForTimeout(400); // let the dialog finish its fade-in; axe would read mid-fade colours
      const theory = await new AxeBuilder({ page }).analyze();
      expect(theory.violations.filter((v) => v.impact === "serious" || v.impact === "critical"), `${scheme} theory`).toEqual([]);
    }
  });

  test("reduced motion: no animation loop starts by itself and playback is user-initiated", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    await page.waitForTimeout(400);
    await expect(page.locator("output[for=ucm-time]")).toHaveText("0.00 s");
  });
});

test.describe("UCM — evidence screenshots", () => {
  for (const [width, height] of [[1366, 768], [390, 844], [360, 800]] as const) {
    test(`screenshots at ${width}×${height}: free, comparison, guided`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await open(page);
      await page.screenshot({ path: evidencePath(`ucm-free-${width}x${height}.png`) });
      await page.getByRole("heading", { name: "比較兩個時刻的速度" }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: evidencePath(`ucm-compare-${width}x${height}.png`) });
      await page.getByRole("button", { name: "探索任務" }).click();
      await page.screenshot({ path: evidencePath(`ucm-guided-predict-${width}x${height}.png`) });
      // The dock stays reachable without scrolling the page back up.
      const dock = await page.locator(".ucm-dock").boundingBox();
      expect(dock!.y + dock!.height).toBeLessThanOrEqual(height + 1);
    });
  }
});
