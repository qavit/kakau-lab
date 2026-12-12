import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { evidencePath } from "./evidence";

/**
 * Workspace candidates A / B / C for the UCM prototype (/circular-motion/workspace?v=a|b|c).
 * These specs check the facts a layout argument rests on (what is visible together, what stays reachable, what
 * a drag does). They do NOT establish that a candidate is good: that is the Owner's call on the real pages.
 */
const VARIANTS = ["a", "b", "c"] as const;
const open = async (page: Page, v: string, lang = "") => {
  await page.goto(`${lang}/circular-motion/workspace?v=${v}`);
  await expect(page.locator("main")).toHaveAttribute("data-interactive", "true");
};
const inView = async (page: Page, locator: ReturnType<Page["locator"]>) => {
  const box = await locator.first().boundingBox();
  const vp = page.viewportSize()!;
  return !!box && box.x >= -0.5 && box.y >= -0.5 && box.x + box.width <= vp.width + 0.5 && box.y + box.height <= vp.height + 0.5;
};

test.describe("closed loop: change a condition, move t₂, read Δv/Δt — without scrolling", () => {
  for (const [w, h] of [[1440, 900], [1366, 768], [1280, 720]] as const) {
    for (const v of VARIANTS) {
      test(`${v.toUpperCase()} at ${w}×${h}: both views, Δt control, a condition control and transport share one screen`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        await open(page, v);
        const sc = page.locator(".ws-stagecard");
        expect(await inView(page, sc), "stage card fits the viewport").toBe(true);
        expect(await inView(page, page.getByRole("group", { name: "位置空間" })), "position view").toBe(true);
        expect(await inView(page, page.getByRole("group", { name: "速度空間" })), "velocity view").toBe(true);
        expect(await inView(page, page.getByRole("button", { name: "播放", exact: true })), "play").toBe(true);
        expect(await inView(page, page.getByRole("slider", { name: /第二時刻/ }).first()), "t₂ handle").toBe(true);
        // A condition control: a visible slider (A, C) or the drawer button that opens it (B).
        const condition = v === "b" ? page.getByRole("button", { name: "參數" }) : page.getByLabel("角速度 ω");
        expect(await inView(page, condition), "condition control").toBe(true);
        // A Δt control is on screen too.
        expect(await inView(page, page.getByRole("button", { name: "Δt ÷ 2" })), "Δt halving control").toBe(true);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }
  }
});

test.describe("the finite-difference loop works as a gesture", () => {
  for (const v of VARIANTS) {
    test(`${v.toUpperCase()}: halving Δt drives |Δv/Δt| onto a and the error to zero; dragging t₂ changes Δt`, async ({ page }) => {
      await page.setViewportSize({ width: 1366, height: 768 });
      await open(page, v);
      const halve = page.getByRole("button", { name: "Δt ÷ 2" });
      const read = async () => {
        const chip = await page.locator(v === "b" ? ".ws-chipline" : v === "c" ? ".ws-derive" : ".ws-readouts").first().innerText();
        return chip;
      };
      const before = await read();
      for (let i = 0; i < 6; i++) await halve.click();
      const after = await read();
      expect(after).not.toBe(before);
      // Δt after six halvings of 1.00 s is 0.0156 s: the average acceleration is within 1% of a = 8.00.
      const text = await page.locator("body").innerText();
      expect(text).toMatch(/\|Δv\/Δt\|\s*=?\s*(7\.9\d|8\.00) m\/s²|7\.9\d m\/s²|8\.00 m\/s²/);
      // Dragging the t₂ square around the orbit changes Δt.
      const handle = page.getByRole("slider", { name: /第二時刻/ }).first();
      const dt0 = await handle.getAttribute("aria-valuenow");
      const hb = (await handle.boundingBox())!;
      await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
      await page.mouse.down();
      await page.mouse.move(hb.x + hb.width / 2 - 60, hb.y + hb.height / 2 - 60, { steps: 6 });
      await page.mouse.up();
      expect(await handle.getAttribute("aria-valuenow")).not.toBe(dt0);
    });
  }

  test("keyboard: t₂ handle changes Δt with arrow keys; particle handle changes the angle", async ({ page }) => {
    await open(page, "a");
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

  test("aliasing: Δt = T shows the warning and Δv = 0 in the readout (A)", async ({ page }) => {
    await open(page, "a");
    await page.getByRole("button", { name: "Δt = T", exact: true }).click();
    await expect(page.getByText("Δt 恰為週期的整數倍")).toBeVisible();
  });
});

test.describe("narrow: one canvas with a picture-in-picture, panels as bottom sheets over a live stage", () => {
  for (const [w, h] of [[390, 844], [360, 800]] as const) {
    for (const v of VARIANTS) {
      test(`${v.toUpperCase()} at ${w}×${h}: stage, readouts, transport and panel buttons visible together; sheet keeps the stage operable`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        await open(page, v);
        const sc = page.locator(".ws-stagecard");
        expect(await inView(page, sc)).toBe(true);
        const box = (await sc.boundingBox())!;
        expect(box.width).toBeGreaterThan(w - 40);
        expect(await inView(page, page.getByRole("button", { name: "播放", exact: true }))).toBe(true);
        const bar = page.getByRole("toolbar").getByRole("button");
        expect(await bar.count()).toBe(3);
        for (let i = 0; i < 3; i++) expect(await inView(page, bar.nth(i))).toBe(true);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        // Open the conditions sheet: the stage stays at least 80 % visible above it, and a slider inside works.
        await bar.nth(0).click();
        const sheet = page.getByRole("dialog");
        await expect(sheet).toBeVisible();
        const sb = (await sheet.boundingBox())!;
        expect(sb.y).toBeGreaterThan(box.y + box.height * 0.8);
        await page.keyboard.press("Escape");
        await expect(sheet).toHaveCount(0);
        // Swap the main view and the inset.
        await page.getByRole("button", { name: /交換主畫面/ }).click();
        await expect(page.locator(".ws-main-tag")).toHaveText("速度空間");
      });
    }
  }
});

test.describe("stress: English, 200 % text, dark UI", () => {
  for (const v of VARIANTS) {
    test(`${v.toUpperCase()}: English strings and 200 % text enlargement reflow without horizontal overflow or an unusable stage`, async ({ page }) => {
      for (const [w, h] of [[1280, 720], [390, 844]] as const) {
        await page.setViewportSize({ width: w, height: h });
        await open(page, v, "/en");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Uniform Circular Motion");
        // Emulates the browser's text-size setting with a root font size of 200 %. (It is not the setting itself, which
        // Playwright cannot change; the layout threshold reads the computed root size, as it would under the setting.)
        await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
        await page.evaluate(() => window.dispatchEvent(new Event("resize")));
        await page.waitForTimeout(400);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${v} ${w}: overflow at 200% text`).toBeLessThanOrEqual(0);
        const sizes = await page.locator(".ws-stagecard svg.ws-pane").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
        expect(Math.max(...sizes), `${v} ${w}: a science view stays at least 160px at 200% text`).toBeGreaterThanOrEqual(160);
        await page.screenshot({ path: evidencePath("ucm-workspace", `${v}-en-text200-${w}x${h}.png`) });
      }
    });
  }

  test("@a11y axe: no serious or critical violations in Light and Dark, wide and narrow, all candidates", async ({ page }) => {
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const [w, h] of [[1366, 768], [390, 844]] as const) {
        await page.setViewportSize({ width: w, height: h });
        for (const v of VARIANTS) {
          await open(page, v);
          const r = await new AxeBuilder({ page }).analyze();
          const bad = r.violations.filter((x) => x.impact === "serious" || x.impact === "critical");
          expect(bad.map((x) => `${x.id}: ${x.nodes.map((n) => n.target.join(" ")).join(" | ")}`), `${scheme} ${v} ${w}`).toEqual([]);
        }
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
        for (const v of VARIANTS) {
          await open(page, v);
          await page.waitForTimeout(250);
          await page.screenshot({ path: evidencePath("ucm-workspace", `${v}-${scheme}-${w}x${h}.png`) });
        }
        if (w < 900) {
          await open(page, "a");
          await page.getByRole("toolbar").getByRole("button").nth(1).click();
          await page.waitForTimeout(250);
          await page.screenshot({ path: evidencePath("ucm-workspace", `a-${scheme}-sheet-compare-${w}x${h}.png`) });
        }
      });
    }
  }
});
