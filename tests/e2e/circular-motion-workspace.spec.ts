import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { evidencePath } from "./evidence";

/**
 * The formal UCM workspace (/circular-motion). These specs check the facts a layout argument rests on (what is
 * visible together, what stays reachable, what a gesture does). They do NOT establish that it is good: that is the
 * Owner's call on the real pages.
 */
const open = async (page: Page, lang = "", query = "") => {
  await page.goto(`${lang}/circular-motion${query || (lang ? "" : "?view=advanced")}`);
  await expect(page.locator("main")).toHaveAttribute("data-interactive", "true");
};
const readout = (page: Page, label: string) => page.locator(".ws-readouts > div").filter({ has: page.locator("dt", { hasText: new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }) }).locator("dd");
const setRange = (page: Page, selector: string, value: string) =>
  page.locator(selector).first().evaluate((el, v) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
const inView = async (page: Page, locator: ReturnType<Page["locator"]>) => {
  const box = await locator.first().boundingBox();
  const vp = page.viewportSize()!;
  return !!box && box.x >= -0.5 && box.y >= -0.5 && box.x + box.width <= vp.width + 0.5 && box.y + box.height <= vp.height + 0.5;
};

test.describe("closed loop: change a condition, move t₂, read Δv/Δt — without scrolling", () => {
  for (const [w, h] of [[1440, 900], [1366, 768], [1280, 720]] as const) {
    test(`${w}×${h}: both views, Δt and condition controls, transport and the Δv readouts share one screen`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page);
      expect(await inView(page, page.locator(".ws-stagecard")), "stage card fits the viewport").toBe(true);
      expect(await inView(page, page.getByRole("group", { name: "位置空間" })), "position view").toBe(true);
      expect(await inView(page, page.getByRole("group", { name: "速度空間" })), "velocity view").toBe(true);
      expect(await inView(page, page.getByRole("button", { name: "播放", exact: true })), "play").toBe(true);
      expect(await inView(page, page.getByRole("slider", { name: /第二時刻/ }).first()), "t₂ handle").toBe(true);
      expect(await inView(page, page.getByLabel("角速度 ω")), "condition control").toBe(true);
      expect(await inView(page, page.getByRole("button", { name: "Δt ÷ 2" })), "Δt halving control").toBe(true);
      // The number the loop is about, and the closed derivation, are not hidden behind the inspector's scroll.
      const summary = (await page.locator(".ws-derive-section summary").boundingBox())!;
      for (const label of ["|Δv|", "|Δv/Δt|", "方向差"]) {
        const box = (await readout(page, label).boundingBox())!;
        expect(box.y + box.height, label).toBeLessThanOrEqual(summary.y + 0.5);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test("the orbit is not smaller than in the approved prototype (≥ 280 px at 1366×768)", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page);
    const d = await page.getByRole("group", { name: "位置空間" }).locator('circle[stroke-dasharray="6 5"]').evaluate((el) => el.getBoundingClientRect().width);
    expect(d).toBeGreaterThanOrEqual(280);
  });
});

test.describe("the finite-difference loop works as a gesture", () => {
  test("halving Δt drives |Δv/Δt| onto a = ω²R and the gap to zero; dragging t₂ changes Δt", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page);
    for (let i = 0; i < 6; i++) await page.getByRole("button", { name: "Δt ÷ 2" }).click();
    // Δt = 1/64 s, ω = 2: |Δv/Δt| = 8·sin(ωΔt/2)/(ωΔt/2) = 7.9997; the gap is ωΔt/2 = 0.90°.
    await expect(readout(page, "|Δv/Δt|")).toHaveText("8.00 m/s²");
    await expect(readout(page, "方向差")).toHaveText("0.9°");
    const handle = page.getByRole("slider", { name: /第二時刻/ }).first();
    const dt0 = await handle.getAttribute("aria-valuenow");
    const hb = (await handle.boundingBox())!;
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    await page.mouse.move(hb.x + hb.width / 2 - 60, hb.y + hb.height / 2 - 60, { steps: 6 });
    await page.mouse.up();
    expect(await handle.getAttribute("aria-valuenow")).not.toBe(dt0);
  });

  test("keyboard: t₂ handle changes Δt with arrow keys; particle handle changes the angle", async ({ page }) => {
    await open(page);
    const t2 = page.getByRole("slider", { name: /第二時刻/ }).first();
    await t2.focus();
    const before = Number(await t2.getAttribute("aria-valuenow"));
    await page.keyboard.press("ArrowRight");
    expect(Number(await t2.getAttribute("aria-valuenow"))).toBeCloseTo(before + 0.05, 5);
    const p = page.getByRole("slider", { name: /質點/ });
    await p.focus();
    await page.keyboard.press("ArrowRight");
    expect(await p.getAttribute("aria-valuenow")).toBe("5");
  });

  test("Δt = T/2 gives |Δv| = 2v; Δt = T shows the warning and Δv = 0; ω = 0 is stable", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Δt = T/2", exact: true }).click();
    await expect(readout(page, "|Δv|")).toHaveText("8.00 m/s");
    await page.getByRole("button", { name: "Δt = T", exact: true }).click();
    await expect(page.getByText("Δt 恰為週期的整數倍")).toBeVisible();
    await expect(readout(page, "|Δv|")).toHaveText("0.00 m/s");
    await setRange(page, 'input[id$="-w"]', "0");
    await expect(readout(page, "週期 T")).toHaveText("無（ω = 0）");
    await expect(page.getByText("ω = 0：質點靜止，沒有速度差可比較。")).toBeVisible();
    await page.locator(".ws-derive-section summary").click();
    await expect(page.locator(".ws-derive")).toContainText("沒有方向可比較");
  });

  test("fixed ω and fixed v change a in opposite senses when R doubles", async ({ page }) => {
    await open(page);
    await setRange(page, 'input[id$="-r"]', "4");
    await expect(readout(page, "速率 v")).toHaveText("8.00 m/s");
    await expect(readout(page, "加速度 a")).toHaveText("16.00 m/s²");
    await setRange(page, 'input[id$="-r"]', "2");
    await page.getByRole("button", { name: "固定 v", exact: true }).click();
    await setRange(page, 'input[id$="-r"]', "4");
    await expect(readout(page, "速率 v")).toHaveText("4.00 m/s");
    await expect(readout(page, "加速度 a")).toHaveText("4.00 m/s²");
    await expect(page.getByTestId("radius-note")).toContainText("縮放已改變：R 2.00 → 4.00 m");
  });
});

test.describe("guided task inside the workspace", () => {
  test("nothing gives the answer away until the task is complete; wrong explanation is refused", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page);
    await page.getByRole("button", { name: "探索任務" }).click();
    await page.locator(".ws-derive-section summary").click();
    const hidden = async () => {
      await expect(page.getByTestId("a-vector")).toHaveCount(0);
      await expect(page.getByTestId("adt-vector")).toHaveCount(0);
      await expect(readout(page, "加速度 a")).toHaveText("—");
      await expect(readout(page, "方向差")).toHaveText("—");
      await expect(page.getByText("完成探索任務後顯示推導。")).toBeVisible();
      await expect(page.getByRole("button", { name: /探索任務中不提供分享/ })).toBeDisabled();
    };
    await hidden();
    await expect(page.getByRole("slider", { name: /第二時刻/ })).toHaveCount(0);
    await expect(readout(page, "|Δv|")).toHaveText("—");
    await expect(page.getByRole("button", { name: "確定預測" })).toBeDisabled();
    await page.getByRole("radio", { name: "背離圓心" }).click();
    await page.getByRole("button", { name: "確定預測" }).click();
    await hidden();
    await expect(page.locator(".ws-guided")).toBeFocused();
    const next = page.getByRole("button", { name: "我看到了，進入解釋" });
    await expect(next).toBeDisabled();
    // Any way of changing Δt counts as observing: here the t₂ handle itself.
    await page.getByRole("slider", { name: /第二時刻/ }).first().focus();
    for (let i = 0; i < 29; i++) await page.keyboard.press("ArrowLeft");
    await expect(next).toBeEnabled();
    await next.click();
    await page.getByRole("button", { name: "速率在悄悄變大" }).click();
    await expect(page.getByRole("alert")).toContainText("不符");
    await page.getByRole("button", { name: "速度的方向一直在改變" }).click();
    await expect(page.getByText("你的預測與結果不同")).toBeVisible();
    await expect(page.getByTestId("a-vector")).toHaveCount(1);
    await expect(page.locator(".ws-derive")).toBeVisible();
  });

  test("leaving a started task asks first; free exploration returns", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "探索任務" }).click();
    await page.getByRole("radio", { name: "指向圓心" }).click();
    await page.getByRole("button", { name: "確定預測" }).click();
    await page.getByRole("button", { name: "自由探索" }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.getByRole("button", { name: "離開任務" }).click();
    await expect(page.getByRole("button", { name: "分享起始設定" })).toBeEnabled();
    await expect(page.getByTestId("a-vector")).toHaveCount(1);
  });

  test("phone: the task opens as a bottom sheet and can be completed there", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    await page.getByRole("button", { name: "探索任務" }).click();
    const sheet = page.getByRole("dialog", { name: "任務" });
    await sheet.getByRole("radio", { name: "指向圓心" }).click();
    await sheet.getByRole("button", { name: "確定預測" }).click();
    for (let i = 0; i < 4; i++) await sheet.getByRole("button", { name: "Δt ÷ 2" }).click();
    await sheet.getByRole("button", { name: "我看到了，進入解釋" }).click();
    await sheet.getByRole("button", { name: "速度的方向一直在改變" }).click();
    await expect(sheet.getByText("你的預測正確。")).toBeVisible();
  });
});

test.describe("reconnected features: share, language, theory, layers, enlarge", () => {
  test("share carries only the starting setup; reopening restores it paused at t = 0; bad links are explained", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await open(page);
    await setRange(page, 'input[id$="-r"]', "3");
    await page.getByRole("button", { name: "視圖圖層" }).click();
    await page.getByRole("checkbox", { name: "軌跡" }).uncheck();
    await page.keyboard.press("Escape");
    // Move the particle late in the experiment: the starting angle is far outside one turn and must still encode.
    await setRange(page, "#ws-time", "25");
    await page.getByRole("slider", { name: /質點/ }).focus();
    await page.keyboard.press("ArrowRight");
    await page.getByRole("button", { name: "分享起始設定" }).click();
    await expect(page.getByRole("status").filter({ hasText: "已複製連結" })).toBeVisible();
    const url = new URL(await page.evaluate(() => navigator.clipboard.readText()));
    expect(url.pathname).toBe("/circular-motion");
    expect(decodeURIComponent(url.search)).not.toMatch(/time|playing|prediction/);
    await open(page, "", url.search);
    await expect(page.locator("output[for=ws-time]")).toHaveText("0.00 s");
    await expect(page.getByLabel("半徑 R")).toHaveValue("3");
    await page.getByRole("button", { name: "視圖圖層" }).click();
    await expect(page.getByRole("checkbox", { name: "軌跡" })).not.toBeChecked();
    await open(page, "", `?s=${encodeURIComponent('{"v":9}')}`);
    await expect(page.getByRole("status").filter({ hasText: "格式版本不相容" })).toBeVisible();
    await expect(page.getByLabel("半徑 R")).toHaveValue("2");
  });

  test("language switch keeps the setup; the old candidate URL lands on the main page", async ({ page }) => {
    await open(page);
    await setRange(page, 'input[id$="-r"]', "3");
    await page.getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL(/\/en\/circular-motion\?s=/);
    await expect(page.getByLabel("Radius R")).toHaveValue("3");
    await page.goto("/circular-motion/workspace?v=b");
    await expect(page).toHaveURL(/\/circular-motion$/);
  });

  test("theory dialog opens, closes with Escape and returns focus", async ({ page }) => {
    await open(page);
    const trigger = page.getByRole("button", { name: "模型與理論" });
    await trigger.click();
    await expect(page.getByRole("dialog", { name: /模型與理論/ })).toBeVisible();
    await expect(page.getByText("ucm-analytic-1")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByText("ucm-analytic-1")).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("layers remove exactly their own figure elements and restore them", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page);
    await setRange(page, "#ws-time", "1");
    await page.getByRole("button", { name: "視圖圖層" }).click();
    for (const [label, testId] of [["位置 r", "position-vector"], ["速度 v", "v-vector"], ["加速度 a", "a-vector"], ["角度 θ、Δθ", "theta-arc"]] as const) {
      await expect(page.getByTestId(testId)).toHaveCount(1);
      await page.getByRole("checkbox", { name: label }).uncheck();
      await expect(page.getByTestId(testId)).toHaveCount(0);
      await page.getByRole("checkbox", { name: label }).check();
      await expect(page.getByTestId(testId)).toHaveCount(1);
    }
  });

  for (const [w, h] of [[1366, 768], [390, 844]] as const) {
    test(`${w}×${h}: each view can be enlarged; state is shared; Esc returns focus`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page);
      const trigger = page.locator('[data-enlarge="position"]');
      const small = (await page.getByRole("group", { name: "位置空間" }).boundingBox())!;
      await trigger.click();
      await expect(page.getByRole("button", { name: "退出放大" })).toBeFocused();
      await expect(page.getByRole("group", { name: "速度空間" })).toHaveCount(0);
      const big = (await page.getByRole("group", { name: "位置空間" }).boundingBox())!;
      expect(big.width).toBeGreaterThanOrEqual(small.width);
      expect(await inView(page, page.getByRole("button", { name: "播放", exact: true }))).toBe(true);
      // Change Δt in the enlarged view, then find it in the other space.
      const t2 = page.getByRole("slider", { name: /第二時刻/ }).first();
      await t2.focus();
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
      await expect(page.getByRole("group", { name: "速度空間" }).getByRole("slider", { name: /第二時刻/ })).toHaveAttribute("aria-valuenow", "1.05");
    });
  }

  test("before hydration a phone is not shown the desktop arrangement", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/circular-motion?view=advanced");
    await expect(page.locator(".ws-inspector")).toBeHidden();
    await expect(page.locator(".ws-actionbar")).toBeVisible();
    await context.close();
  });
});

test.describe("narrow: one canvas with a picture-in-picture, panels as bottom sheets over a live stage", () => {
  for (const [w, h] of [[390, 844], [360, 800]] as const) {
    test(`${w}×${h}: stage, readouts, transport and panel buttons visible together; sheet keeps the stage operable`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page);
      const sc = page.locator(".ws-stagecard");
      expect(await inView(page, sc)).toBe(true);
      const box = (await sc.boundingBox())!;
      expect(box.width).toBeGreaterThan(w - 40);
      expect(await inView(page, page.getByRole("button", { name: "播放", exact: true }))).toBe(true);
      const bar = page.getByRole("toolbar").getByRole("button");
      expect(await bar.count()).toBe(3);
      for (let i = 0; i < 3; i++) expect(await inView(page, bar.nth(i))).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await bar.nth(0).click();
      const sheet = page.getByRole("dialog", { name: "條件" });
      await expect(sheet).toBeVisible();
      // Judged on the canvas as it is with the panel open (the stage gives up its extra height then, never below 300 px).
      const live = (await sc.boundingBox())!;
      expect(live.height).toBeGreaterThanOrEqual(300);
      expect((await sheet.boundingBox())!.y).toBeGreaterThan(live.y + live.height * 0.8);
      await page.keyboard.press("Escape");
      await expect(sheet).toHaveCount(0);
      await page.getByRole("button", { name: /交換主畫面/ }).click();
      await expect(page.locator(".ws-main-tag")).toHaveText("速度空間");
      // The swap button sits beside the inset, not over its figure.
      const swap = (await page.locator(".ws-swap").boundingBox())!;
      const inset = (await page.locator(".ws-inset .ws-pane").boundingBox())!;
      expect(swap.x + swap.width).toBeLessThanOrEqual(inset.x + 1);
    });
  }
});

test.describe("stress: English, 200 % text, dark UI", () => {
  test("English strings and 200 % text reflow without overflow; narrow views stack instead of shrinking", async ({ page }) => {
    for (const [w, h] of [[1280, 720], [390, 844]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await open(page, "/en");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Uniform Circular Motion");
      // Emulates the browser's text-size setting with a root font size of 200 %. (It is not the setting itself, which
      // Playwright cannot change; the layout threshold reads the computed root size, as it would under the setting.)
      await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
      await page.evaluate(() => window.dispatchEvent(new Event("resize")));
      await page.waitForTimeout(400);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${w}: overflow at 200% text`).toBeLessThanOrEqual(0);
      const sizes = await page.locator(".ws-stagecard svg.ws-pane").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
      expect(Math.max(...sizes), `${w}: a science view stays large`).toBeGreaterThanOrEqual(160);
      if (w === 390) expect(Math.min(...sizes), "both views stay readable").toBeGreaterThanOrEqual(300);
      // No label runs past the edge of its figure.
      const clipped = await page.locator(".ws-stagecard svg.ws-pane").evaluateAll((svgs) => svgs.flatMap((svg) => {
        const box = svg.getBoundingClientRect();
        return [...svg.querySelectorAll("text")].filter((t) => { const r = t.getBoundingClientRect(); return r.left < box.left - 2 || r.right > box.right + 2; }).map((t) => t.textContent);
      }));
      expect(clipped, `${w}`).toEqual([]);
      await page.screenshot({ path: evidencePath("ucm-workspace", `en-text200-${w}x${h}.png`), fullPage: true });
    }
  });

  test("@a11y axe: no serious or critical violations (light/dark × wide/narrow; free, task, sheet, theory, layers)", async ({ page }) => {
    test.setTimeout(120_000);
    const check = async (label: string) => {
      await page.waitForTimeout(350); // let fades and slides finish; axe would read mid-transition colours
      const r = await new AxeBuilder({ page }).analyze();
      const bad = r.violations.filter((x) => x.impact === "serious" || x.impact === "critical");
      expect(bad.map((x) => `${x.id}: ${x.nodes.map((n) => n.target.join(" ")).join(" | ")}`), label).toEqual([]);
    };
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const [w, h] of [[1366, 768], [390, 844]] as const) {
        await page.setViewportSize({ width: w, height: h });
        await open(page);
        await check(`${scheme} ${w} free`);
        await page.getByRole("button", { name: "視圖圖層" }).click();
        await check(`${scheme} ${w} layers`);
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "模型與理論" }).click();
        await check(`${scheme} ${w} theory`);
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "探索任務" }).click();
        await check(`${scheme} ${w} task`);
      }
    }
  });
});

test.describe("evidence screenshots (real pages)", () => {
  for (const scheme of ["light", "dark"] as const) {
    for (const [w, h] of [[1440, 900], [1366, 768], [1280, 720], [390, 844], [360, 800]] as const) {
      test(`screenshots ${scheme} ${w}×${h}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize({ width: w, height: h });
        await open(page);
        await page.waitForTimeout(250);
        await page.screenshot({ path: evidencePath("ucm-workspace", `${scheme}-${w}x${h}.png`) });
        await page.getByRole("button", { name: "探索任務" }).click();
        await page.waitForTimeout(250);
        await page.screenshot({ path: evidencePath("ucm-workspace", `${scheme}-task-${w}x${h}.png`) });
      });
    }
  }
});

test("readouts agree with values worked by hand for a clockwise case (ω = −3 rad/s, R = 1.5 m, Δt = 1 s)", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await open(page);
  await setRange(page, 'input[id$="-w"]', "-3");
  await setRange(page, 'input[id$="-r"]', "1.5");
  // v = |ω|R = 4.5; a = ω²R = 13.5; T = 2π/3 = 2.09; Δθ = 3 rad = 171.9°; |Δv| = 2·4.5·sin 1.5 = 8.98; gap = Δθ/2 = 85.9°.
  for (const [label, value] of [["速率 v", "4.50 m/s"], ["加速度 a", "13.50 m/s²"], ["週期 T", "2.09 s"], ["|Δv|", "8.98 m/s"], ["|Δv/Δt|", "8.98 m/s²"], ["方向差", "85.9°"]] as const) {
    await expect(readout(page, label)).toHaveText(value);
  }
  await expect(page.getByRole("button", { name: /反轉轉向/ })).toContainText("順時針");
  // Clockwise at θ = 0: the velocity arrow points down the screen, the acceleration toward the centre (left).
  const v = (await page.getByTestId("v-vector").locator("line").evaluate((l) => [Number(l.getAttribute("y2")) - Number(l.getAttribute("y1"))]))[0];
  expect(v).toBeGreaterThan(0);
  const a = (await page.getByTestId("a-vector").locator("line").evaluate((l) => [Number(l.getAttribute("x2")) - Number(l.getAttribute("x1"))]))[0];
  expect(a).toBeLessThan(0);
});
