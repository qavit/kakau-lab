import { expect, test, type Page } from "@playwright/test";
import { evidencePath } from "./evidence";

/**
 * UCM workspace defect regressions (2026-12-15). One test per defect in
 * docs/periodic-motion/ucm-defect-repair-20261215.md. These check facts the DOM can state (what is inside the
 * pane, which marker carries the selection, which text is shown). They do not accept visual quality: that needs
 * the screenshots and the Owner's eyes.
 */
const open = async (page: Page, lang = "") => {
  await page.goto(`${lang}/circular-motion${lang ? "" : "?view=advanced"}`);
  await expect(page.locator("main")).toHaveAttribute("data-interactive", "true");
};
const t2 = (page: Page) => page.getByRole("slider", { name: /第二時刻/ });
const dtOf = async (page: Page) => Number(await t2(page).first().getAttribute("aria-valuenow"));
const press = async (page: Page, loc: ReturnType<Page["locator"]>) => {
  const b = (await loc.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.up();
};
const setRange = (page: Page, selector: string, value: string) =>
  page.locator(selector).first().evaluate((el, v) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);

test.describe("D1 · a·Δt tangent is never silently cropped by the velocity view", () => {
  test("for every Δt the tangent is fully inside the pane, or its truncation is marked", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page);
    const svg = page.getByRole("group", { name: "速度空間" });
    let sawClip = false; let sawGrow = false;
    for (const logDt of ["-1", "-0.5", "0", "0.3", "0.6", "0.8", "1"]) {
      await setRange(page, 'input[id$="-dt"]', logDt);
      const box = (await svg.boundingBox())!;
      const vec = page.getByTestId("adt-vector");
      if (await vec.count()) {
        const b = (await vec.boundingBox())!;
        expect(b.x, `Δt=10^${logDt}`).toBeGreaterThanOrEqual(box.x - 0.5); expect(b.y).toBeGreaterThanOrEqual(box.y - 0.5);
        expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 0.5); expect(b.y + b.height).toBeLessThanOrEqual(box.y + box.height + 0.5);
        await expect(page.getByTestId("adt-clipped")).toHaveCount(0);
      } else {
        await expect(page.getByTestId("adt-clipped"), `Δt=10^${logDt}`).toHaveCount(1);
        await expect(svg).toContainText("a·Δt 超出視圖");
        sawClip = true;
      }
      sawGrow ||= (await page.getByTestId("view-grown").count()) > 0;
    }
    expect(sawGrow, "the view widened for mid-size Δt").toBe(true);
    expect(sawClip, "the cap was reached and marked for the largest Δt").toBe(true);
  });
});

test.describe("D2 · Δv = 0 shows no direction", () => {
  test("Δt = T: label says Δv = 0, the gap readout is —, and the derivation says there is no direction", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page);
    await page.locator(".ws-derive-section summary").click();
    await page.getByRole("button", { name: "Δt = T", exact: true }).click();
    await expect(page.getByTestId("dv-zero")).toHaveText("Δv = 0");
    await expect(page.locator(".ws-derive")).toContainText("沒有方向");
    await expect(page.locator(".ws-derive")).not.toContainText("sinc");
    await expect(page.locator(".ws-readouts div", { hasText: "方向差" }).locator("dd")).toHaveText("—");
    // Leaving the aliasing state removes the label again.
    await page.getByRole("button", { name: "Δt ÷ 2" }).click();
    await expect(page.getByTestId("dv-zero")).toHaveCount(0);
  });
});

test.describe("D4 · markers and state stay in step between the two spaces", () => {
  test("pressing a t₂ handle beyond one period does not change Δt; dragging past T keeps going", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page);
    for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "Δt × 2" }).click(); // 4 s = 1.27 T
    expect(await dtOf(page)).toBeCloseTo(4, 5);
    await press(page, t2(page).first()); // position space
    expect(await dtOf(page)).toBeCloseTo(4, 1);
    await press(page, t2(page).nth(1)); // velocity space
    expect(await dtOf(page)).toBeCloseTo(4, 1);
    // A small drag in the velocity space moves Δt a little, never by a full turn.
    const hb = (await t2(page).nth(1).boundingBox())!;
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    await page.mouse.move(hb.x + hb.width / 2 + 12, hb.y + hb.height / 2 + 6, { steps: 4 });
    await page.mouse.up();
    expect(Math.abs((await dtOf(page)) - 4)).toBeLessThan(1);
  });

  test("a marker hovered or focused in one space is emphasised in the other; t₁ is marked in both", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page);
    await expect(page.locator(".ws-halo")).toHaveCount(0);
    await t2(page).first().focus();
    // Halo in both panes (the focused marker itself and its twin).
    await expect(page.getByRole("group", { name: "位置空間" }).locator(".ws-halo")).toHaveCount(1);
    await expect(page.getByRole("group", { name: "速度空間" }).locator(".ws-halo")).toHaveCount(1);
    await page.getByRole("slider", { name: /第一時刻/ }).focus();
    await expect(page.getByRole("group", { name: "速度空間" }).locator(".ws-halo")).toHaveCount(1);
    // t₁ appears on the velocity tip as well as on the orbit.
    await expect(page.getByRole("group", { name: "速度空間" })).toContainText("t₁");
    await expect(page.getByRole("group", { name: "位置空間" })).toContainText("t₁");
  });

  test("phone: after swapping the views the same Δt, both t markers and the selection survive; handle targets ≥ 44 px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    // Δt > T on the phone: the compare sheet holds the buttons.
    await page.getByRole("toolbar").getByRole("button").nth(1).click();
    for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "Δt × 2" }).click();
    await page.keyboard.press("Escape");
    const before = await dtOf(page);
    const label = async () => (await page.locator(".ws-main-tag").innerText());
    const first = await label();
    await page.getByRole("button", { name: /交換主畫面/ }).click();
    expect(await label()).not.toBe(first);
    expect(await dtOf(page)).toBeCloseTo(before, 5);
    for (const name of ["位置空間", "速度空間"]) {
      const pane = page.getByRole("group", { name });
      await expect(pane).toContainText(/t₁|1/);
      await expect(pane).toContainText(/t₂|2/);
    }
    // Selection is workspace state, not pane state: focusing t₂ in the main pane marks it in the inset too.
    await t2(page).first().focus();
    expect(await page.locator(".ws-halo").count()).toBeGreaterThanOrEqual(2);
    // Touch targets: the transparent hit circle of every handle is at least 44 px across.
    const hits = await page.locator(".ws-handle > circle:first-child").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
    for (const w of hits) expect(w).toBeGreaterThanOrEqual(43.5);
  });
});

test.describe("D3 · schematic and quantitative vectors are named on the figure itself", () => {
  test("the tags live inside each pane, so they survive layers off, swapping and the inset", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page);
    await expect(page.getByRole("group", { name: "位置空間" })).toContainText("示意：箭頭長度非比例");
    await expect(page.getByRole("group", { name: "速度空間" })).toContainText("定量：長度依比例");
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    await page.getByRole("toolbar").getByRole("button").nth(2).click(); // a sheet opening and closing must not lose the tags
    await page.keyboard.press("Escape");
    await expect(page.getByRole("group", { name: "位置空間" })).toContainText("示意");
    await expect(page.getByRole("group", { name: "速度空間" })).toContainText("依比例");
    await page.getByRole("button", { name: /交換主畫面/ }).click();
    await expect(page.getByRole("group", { name: "位置空間" })).toContainText("示意");
    await expect(page.getByRole("group", { name: "速度空間" })).toContainText("依比例");
    // English, with every layer switched off.
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page, "/en");
    await page.getByRole("button", { name: "View layers" }).click();
    for (const l of ["Position r", "Velocity v", "Acceleration a", "Angles θ, Δθ", "Trail"]) await page.getByRole("checkbox", { name: l }).uncheck();
    await expect(page.getByRole("group", { name: "Position space" })).toContainText(/Schematic/);
    await expect(page.getByRole("group", { name: "Velocity space" })).toContainText(/To scale|scale/);
  });
});

test.describe("D5 · the velocity view says when it rescales", () => {
  test("changing R announces the new scale; the scale bar tracks it; the note goes away", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page);
    await expect(page.getByTestId("rescale-note")).toHaveCount(0);
    await setRange(page, 'input[id$="-r"]', "3.5");
    await expect(page.getByTestId("rescale-note")).toContainText("縮放已改變：v 4.00 → 7.00 m/s");
    await expect(page.getByTestId("rescale-note")).toHaveCount(0, { timeout: 6000 });
    await open(page, "/en");
    await setRange(page, 'input[id$="-r"]', "3.5");
    await expect(page.getByTestId("rescale-note")).toContainText("Rescaled: v 4.00 → 7.00 m/s");
  });
});

test.describe("evidence screenshots (after the fixes; not a visual acceptance)", () => {
  const shot = (page: Page, name: string) => page.screenshot({ path: evidencePath("ucm-defects-20261215", `${name}.png`) });
  test("desktop 1366×768", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page);
    await shot(page, "d1-default-dt1-view-widened");
    for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "Δt × 2" }).click();
    await shot(page, "d1-dt4-tangent-clipped-marked");
    await page.getByRole("button", { name: "Δt = T", exact: true }).click();
    await shot(page, "d2-dt-eq-T-no-direction");
    await page.getByRole("button", { name: "Δt ÷ 2" }).click();
    await setRange(page, 'input[id$="-r"]', "3.5");
    await shot(page, "d5-R-changed-rescale-note");
    await t2(page).first().hover();
    await shot(page, "d4-hover-t2-halo-both-spaces");
  });
  test("phone 390×844 swapped", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    await shot(page, "phone-position-main");
    await page.getByRole("button", { name: /交換主畫面/ }).click();
    await page.locator(".ws-inset [role=slider]").nth(1).hover();
    await shot(page, "phone-swapped-hover-t2");
  });
  test("English, dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page, "/en");
    await shot(page, "en-dark-default");
  });
});
