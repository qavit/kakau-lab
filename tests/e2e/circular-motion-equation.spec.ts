import { expect, test, type Page } from "@playwright/test";

/* The Interactive Equation: holding, linked controls, change arrows, linked highlighting and the formal route.
 * Expected numbers are worked out here by hand, not by calling the model. */

async function open(page: Page, path = "/circular-motion") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(path);
  await page.locator("main[data-interactive]").waitFor();
}
async function openFree(page: Page, lens: string) {
  await open(page);
  await page.getByRole("button", { name: "自由探索" }).click();
  await page.getByRole("button", { name: lens, exact: true }).click();
}
const slider = (page: Page, name: string) => page.getByRole("slider", { name, exact: true });
const R = (page: Page) => slider(page, "半徑 R");
const v = (page: Page) => slider(page, "切線速率 v");
const w = (page: Page) => slider(page, "角速度 ω（正為逆時針）");
const a = (page: Page) => slider(page, "向心加速度 a");
const symbol = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("one quantity is held; both lock controls are the same state and switching keeps every value", async ({ page }) => {
  await openFree(page, "角速度與切線速率");
  await expect(R(page)).toBeDisabled();
  await expect(symbol(page, "固定半徑 R")).toHaveAttribute("aria-pressed", "true");
  const eq = page.getByTestId("eq");
  await expect(eq).toContainText("2.00 m/s = 2.00 m × 1.00 rad/s");
  await page.getByRole("button", { name: "固定角速度", exact: true }).click(); // the icon beside the slider
  await expect(symbol(page, "固定角速度 ω")).toHaveAttribute("aria-pressed", "true");
  await expect(symbol(page, "固定半徑 R")).toHaveAttribute("aria-pressed", "false");
  await expect(w(page)).toBeDisabled();
  await expect(R(page)).toBeEnabled();
  await expect(eq).toContainText("2.00 m/s = 2.00 m × 1.00 rad/s");
  await symbol(page, "固定切線速率 v").press("Enter"); // the symbol, by keyboard
  await expect(v(page)).toBeDisabled();
  await expect(page.getByRole("button", { name: "已固定切線速率", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(eq).toContainText("2.00 m/s = 2.00 m × 1.00 rad/s");
});

test("every held quantity stays while each of the others is set", async ({ page }) => {
  await openFree(page, "向心加速度");
  const eq = page.getByTestId("eq");
  // R held (2 m): v = 3 gives ω = 1.5 and a = 4.5.
  await v(page).fill("3");
  await expect(w(page)).toHaveValue("1.5");
  await expect(a(page)).toHaveValue("4.5");
  await a(page).fill("2");
  await expect(v(page)).toHaveValue("2");
  // ω held (1 rad/s): R = 3 gives v = 3, a = 3.
  await symbol(page, "固定角速度 ω").click();
  await R(page).fill("3");
  await expect(eq).toContainText("3.00 m/s² = 3.00 m × (1.00 rad/s)²");
  // v held (3 m/s): R = 1.5 gives ω = 2, a = 6.
  await symbol(page, "固定切線速率 v").click();
  await R(page).fill("1.5");
  await expect(eq).toContainText("6.00 m/s² = 1.50 m × (2.00 rad/s)²");
  // a held (6 m/s²): ω = 1.5 needs R = 6 / 2.25 = 2.67.
  await symbol(page, "固定向心加速度 a").click();
  await w(page).fill("1.5");
  await expect(R(page)).toHaveValue("2.67");
  await expect(a(page)).toHaveValue("6");
  await expect(a(page)).toBeDisabled();
});

test("limits stop the change instead of moving the held quantity; rest and reversal stay defined", async ({ page }) => {
  await openFree(page, "角速度與切線速率");
  await w(page).fill("-1.5");
  await expect(v(page)).toHaveValue("3"); // speed is never negative
  await v(page).fill("2");
  await expect(w(page)).toHaveValue("-1"); // the sense of rotation is kept
  await v(page).fill("0");
  await expect(w(page)).toHaveValue("0");
  await v(page).fill("2");
  await expect(w(page)).toHaveValue("-1"); // and remembered through rest
  await symbol(page, "固定切線速率 v").click();
  // v = 2 held: |ω| may reach 2 (R = 1 m), not the 2.5 rad/s of the model; the slider ends there.
  await w(page).press("End");
  await expect(v(page)).toHaveValue("2");
  await expect(R(page)).toHaveValue("1");
  await expect(w(page)).toHaveValue("2");
});

test("arrows show the direction from where the operation began, without moving the formula", async ({ page }) => {
  await openFree(page, "角速度與切線速率");
  const layout = () => page.locator(".ex-formula-main .ex-q").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }));
  const before = await layout();
  const box = (await w(page).boundingBox())!;
  const at = (value: number) => box.x + box.width * ((value + 2.5) / 5);
  await page.mouse.move(at(1), box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(at(2), box.y + box.height / 2, { steps: 4 });
  await expect(page.getByTestId("trend-w")).toHaveAttribute("data-dir", "up");
  await expect(page.getByTestId("trend-v")).toHaveAttribute("data-dir", "up");
  await expect(page.getByTestId("trend-R")).toHaveCount(0); // held
  expect(await layout()).toEqual(before);
  await page.mouse.move(at(0.4), box.y + box.height / 2, { steps: 6 });
  await expect(page.getByTestId("trend-w")).toHaveAttribute("data-dir", "down");
  await page.mouse.up();
  await expect(page.getByTestId("trend-w")).toHaveCount(0);
  await w(page).press("ArrowRight"); // one keyboard step gives the same brief feedback
  await expect(page.getByTestId("trend-v")).toHaveAttribute("data-dir", "up");
  await expect(page.getByTestId("trend-v")).toHaveCount(0);
});

test("switching the lock, the unit or letting time run shows no arrow", async ({ page }) => {
  await openFree(page, "角速度與切線速率");
  const arrows = page.locator(".ex-trend");
  await symbol(page, "固定角速度 ω").click();
  await expect(arrows).toHaveCount(0);
  await page.getByRole("button", { name: "設定" }).click();
  await page.getByRole("radio", { name: "度", exact: true }).check();
  await expect(arrows).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "播放" }).first().click();
  await page.waitForTimeout(500);
  await expect(arrows).toHaveCount(0);
});

test("a held radius also holds against the ring; a flick keeps it", async ({ page }) => {
  await openFree(page, "角速度與切線速率");
  await page.getByTestId("ring-0").focus();
  await page.keyboard.press("ArrowUp");
  await expect(R(page)).toHaveValue("2");
  await expect(page.getByTestId("coach")).toHaveText("半徑已固定");
  await symbol(page, "固定角速度 ω").click();
  await page.getByTestId("ring-0").focus();
  await page.keyboard.press("ArrowUp");
  await expect(R(page)).not.toHaveValue("2");
  await expect(w(page)).toHaveValue("1");
});

test("two bodies: own locks when independent, one shared quantity when tied", async ({ page }) => {
  await openFree(page, "角速度與切線速率");
  await page.getByRole("button", { name: "加入第二質點" }).click();
  await expect(page.locator(".ex-lock[aria-pressed]")).toHaveCount(0);
  await expect(page.getByRole("img", { name: "甲乙共用同一甲的角速度" }).or(page.locator(".ex-lock.is-linked").first())).toBeVisible();
  await slider(page, "甲的角速度 ω（正為逆時針）").fill("2");
  await expect(slider(page, "乙的角速度 ω（正為逆時針）")).toHaveValue("2");
  await page.getByRole("button", { name: "各自獨立" }).click();
  await expect(page.locator(".ex-lock[aria-pressed='true']")).toHaveCount(2);
  await slider(page, "甲的角速度 ω（正為逆時針）").fill("1");
  await expect(slider(page, "乙的角速度 ω（正為逆時針）")).toHaveValue("2");
});

test("arc length, angle and radius: any one held", async ({ page }) => {
  await open(page);
  const eq = page.getByTestId("arc-eq");
  await expect(eq).toContainText("4.00 m = 2.00 m × 2.00 rad");
  await slider(page, "弧長 s").fill("5"); // R held: Δθ = 2.5
  await expect(eq).toContainText("5.00 m = 2.00 m × 2.50 rad");
  await symbol(page, "固定弧長 s").click();
  await R(page).fill("1"); // s held: Δθ = 5
  await expect(eq).toContainText("5.00 m = 1.00 m × 5.00 rad");
});

test("T, f and ω are one degree of freedom: setting any sets the others, with nothing to lock", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "週期與頻率" }).click();
  await slider(page, "頻率 f").fill("0.5");
  await expect(slider(page, "週期 T")).toHaveValue("2");
  await expect(page.getByTestId("eq")).toContainText("2.00 s");
  await expect(page.getByTestId("eq")).toContainText("0.500 Hz");
  await expect(page.locator(".ex-def-card .ex-lock")).toHaveCount(0);
});

test("pointing at a quantity marks it in the figure and the controls", async ({ page }) => {
  await openFree(page, "角速度與切線速率");
  await page.locator(".ex-formula-main [data-q='v']").hover();
  await expect(page.locator(".ex")).toHaveAttribute("data-hl", "v");
  await expect(page.locator(".ex-stage svg [data-q='v']").first()).not.toHaveCSS("filter", "none");
  await page.locator(".ex-param[data-q='R']").hover();
  await expect(page.locator(".ex")).toHaveAttribute("data-hl", "R");
});

test("formal route: explorer by default, analysis carries the motion, old links and prototypes keep working", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("button", { name: "認識物理量" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "對照 A" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "總覽" })).toHaveCount(0);
  await page.getByRole("button", { name: "自由探索" }).click();
  await page.getByRole("button", { name: "角速度與切線速率", exact: true }).click();
  await w(page).fill("-1.5");
  await page.getByTestId("advanced").click();
  await expect(page).toHaveURL(/view=advanced&s=/);
  await expect(page.getByLabel("半徑 R")).toHaveValue("2");
  expect(decodeURIComponent(page.url())).toContain('"omega":-1.5');
  await page.getByRole("link", { name: "返回探索" }).click();
  await expect(page.getByRole("button", { name: "認識物理量" })).toBeVisible();
  await page.goto("/circular-motion/explore/lens");
  await expect(page.getByRole("link", { name: "對照 A" })).toBeVisible();
});

test.describe("touch phone @mobile", () => {
  test.use({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });

  test("tap a symbol or a lock icon to hold; targets are large enough and nothing overflows @mobile", async ({ page }) => {
    await openFree(page, "向心加速度");
    await symbol(page, "固定角速度 ω").tap();
    await expect(w(page)).toBeDisabled();
    await page.getByRole("button", { name: "固定切線速率", exact: true }).tap();
    await expect(v(page)).toBeDisabled();
    for (const target of [symbol(page, "固定切線速率 v"), page.locator(".ex-lock").first()]) {
      const box = (await target.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(30);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test("explaining a term never changes what is held @mobile", async ({ page }) => {
    await openFree(page, "角速度與切線速率");
    await page.getByRole("button", { name: "解說", exact: true }).tap();
    await page.locator(".ex-param [data-term='omega']").tap();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(symbol(page, "固定半徑 R")).toHaveAttribute("aria-pressed", "true");
    await expect(w(page)).toHaveValue("1");
  });
});

test("nothing overflows sideways with text at 200 %", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openFree(page, "向心加速度");
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  for (const lens of ["向心加速度", "週期與頻率", "角速度與切線速率"]) {
    await page.getByRole("button", { name: lens, exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test("comparisons and analyses open on request, keep the state and give it back", async ({ page }) => {
  await open(page);
  const extra = page.locator(".ex-sub, .ex-dials, .ex-three, .ex-pair, .ex-compare-rad, .ex-graph");
  const concepts = ["角位移與弧度", "角速度", "週期與頻率", "切線速率與速度", "加速度"];
  for (const name of concepts) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(extra).toHaveCount(0); // nothing closed is drawn
  }
  await symbol(page, "固定角速度 ω").click();
  await R(page).fill("3");
  await page.getByRole("button", { name: "放大" }).click();
  const camera = await page.locator(".ex-viewer > svg").first().getAttribute("viewBox");
  await page.getByRole("button", { name: "圖形與推導分析" }).click();
  await expect(page.getByTestId("sub-state")).toContainText("R = 3.00 m");
  await expect(page.locator(".ex-figure")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "返回" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "圖形與推導分析" })).toBeFocused();
  await expect(R(page)).toHaveValue("3");
  await expect(symbol(page, "固定角速度 ω")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".ex-viewer > svg").first()).toHaveAttribute("viewBox", camera!);
  await page.getByRole("button", { name: "大小與關係比較" }).click();
  await expect(page.getByTestId("same-w-3")).toBeVisible();
});

for (const [width, height] of [[1440, 900], [390, 844]] as const) {
  test(`secondary views fit ${width}px without sideways scrolling`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    for (const name of ["角位移與弧度", "角速度", "週期與頻率", "切線速率與速度", "加速度"]) {
      await page.getByRole("button", { name, exact: true }).click();
      for (const panel of ["大小與關係比較", "圖形與推導分析"]) {
        const entry = page.getByRole("button", { name: panel });
        if (!(await entry.count())) continue;
        await entry.click();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        await page.getByRole("button", { name: "返回" }).click();
      }
    }
  });
}
