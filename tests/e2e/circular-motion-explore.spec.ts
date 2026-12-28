import { expect, test, type Page } from "@playwright/test";

/* The two UCM exploration prototypes. Expected numbers are worked out here by hand, not by calling the model. */

async function open(page: Page, name: "race" | "lens") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/circular-motion/explore/${name}`);
  await page.locator("main[data-interactive]").waitFor();
}
const cells = (page: Page, key: string) => page.getByTestId(`row-${key}`).locator("td");

test("A: usable at once, and the two locks give the two comparisons", async ({ page }) => {
  await open(page, "race");
  // Same ω = 1.5 rad/s, R = 1.2 m and 2.4 m: v = 1.8 and 3.6 m/s.
  await expect(cells(page, "v")).toHaveText(["1.80", "3.60", "2.00 倍"]);
  await page.getByRole("button", { name: "加速度", exact: true }).click();
  await expect(cells(page, "a")).toHaveText(["2.70", "5.40", "2.00 倍"]);
  await page.getByRole("button", { name: "跑得一樣快" }).click();
  // Same v = 1.8 m/s: ω of the big circle halves, and so does its a.
  await expect(cells(page, "v")).toHaveText(["1.80", "1.80", "1.00 倍"]);
  await expect(cells(page, "a")).toHaveText(["2.70", "1.35", "0.50 倍"]);
});

test("A: dragging a ring changes that radius", async ({ page }) => {
  await open(page, "race");
  const ring = page.getByTestId("ring-0");
  await ring.focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowUp");
  await expect(cells(page, "R").first()).toHaveText("2.00");
  const box = (await ring.locator("rect").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x - 60, box.y + 60, { steps: 6 });
  await page.mouse.up();
  await expect(cells(page, "R").first()).not.toHaveText("2.00");
});

test("A: running accumulates path = R × angle for both", async ({ page }) => {
  await open(page, "race");
  await page.getByRole("button", { name: "播放" }).click();
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "暫停" }).click();
  const a = parseFloat((await page.getByTestId("path-0").textContent())!);
  const b = parseFloat((await page.getByTestId("path-1").textContent())!);
  expect(a).toBeGreaterThan(0.5);
  expect(b / a).toBeGreaterThan(1.8);
  expect(b / a).toBeLessThan(2.2);
});

test("B: moving the body by keyboard links arc, radius and angle", async ({ page }) => {
  await open(page, "lens");
  await page.getByTestId("body-0").focus();
  for (let i = 0; i < 18; i++) await page.keyboard.press("ArrowLeft"); // 90°
  await expect(page.getByTestId("eq")).toContainText("3.14 m = 2.00 m × 1.57");
  await page.getByRole("button", { name: "改用度" }).click();
  await expect(page.getByTestId("theta")).toContainText("90°");
});

test("B: each lens shows its own relation, with consistent numbers", async ({ page }) => {
  await open(page, "lens");
  await page.getByRole("button", { name: "週期與頻率" }).click();
  await expect(page.getByTestId("period")).toHaveText("6.28 s"); // ω = 1
  await page.getByRole("button", { name: "角速度與切線速率" }).click();
  await expect(page.getByTestId("eq")).toContainText("2.00 m/s = 2.00 m × 1.00 rad/s");
  await page.getByRole("button", { name: "向心加速度" }).click();
  await expect(page.getByTestId("eq")).toContainText("2.00 m/s²");
  await page.getByRole("button", { name: "速度變化量" }).click();
  // |Δv| = 2 v sin(ωΔt/2) = 4 sin 0.5 = 1.918 over 1 s.
  await expect(page.getByTestId("abar")).toHaveText("1.92 m/s²");
});

test("B: a flick of the body sets how fast it turns", async ({ page }) => {
  await open(page, "lens");
  await page.getByRole("button", { name: "角速度與切線速率" }).click();
  const box = (await page.getByTestId("body-0").locator("circle").last().boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) { await page.mouse.move(x - i * 4, y - i * 14); await page.waitForTimeout(16); }
  await page.mouse.up();
  await expect(page.getByLabel("角速度（正為逆時針）", { exact: true })).not.toHaveValue("1");
});

test("phone: no sideways scroll, and the stage is first", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const name of ["race", "lens"] as const) {
    await open(page, name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const stage = (await page.locator(".ex-stage").boundingBox())!;
    expect(stage.y).toBeLessThan(260);
  }
});

test("B: a second body joins on request, and every lens compares the two", async ({ page }) => {
  await open(page, "lens");
  await expect(page.getByTestId("body-1")).toHaveCount(0);
  await page.getByRole("button", { name: "加入第二質點" }).click();
  await expect(page.getByTestId("body-1")).toHaveCount(1);
  // First body R = 2, ω = 1; the newcomer takes half the radius at the same ω.
  await page.getByRole("button", { name: "角速度與切線速率" }).click();
  await expect(cells(page, "v")).toHaveText(["2.00", "1.00", "0.50 倍"]);
  await page.getByRole("button", { name: "向心加速度" }).click();
  await expect(cells(page, "a")).toHaveText(["2.00", "1.00", "0.50 倍"]);
  await page.getByRole("button", { name: "等速率" }).click();
  await expect(cells(page, "v")).toHaveText(["2.00", "2.00", "1.00 倍"]);
  await expect(cells(page, "a")).toHaveText(["2.00", "4.00", "2.00 倍"]);
  await page.getByRole("button", { name: "週期與頻率" }).click();
  await expect(cells(page, "T")).toHaveText(["6.28", "3.14", "0.50 倍"]);
  await page.getByRole("button", { name: "速度變化量" }).click();
  // Over 1 s: |Δv| = 2 v sin(ω/2), v = 2: 4 sin 0.5 = 1.92 and 4 sin 1 = 3.37.
  await expect(cells(page, "dv").nth(0)).toHaveText("1.92");
  await expect(cells(page, "dv").nth(1)).toHaveText("3.37");
  await page.getByRole("button", { name: "移除第二質點" }).click();
  await expect(page.getByTestId("body-1")).toHaveCount(0);
  await expect(page.getByTestId("abar")).toHaveText("1.92 m/s²");
});

test("B: the velocity diagram keeps one scale, so a faster body draws a longer arrow", async ({ page }) => {
  await open(page, "lens");
  await page.getByRole("button", { name: "速度變化量" }).click();
  const radius = () => page.getByTestId("hodo-0").locator("circle").getAttribute("r").then(Number);
  const before = await radius();
  await page.getByLabel("角速度（正為逆時針）", { exact: true }).fill("2");
  expect((await radius()) / before).toBeCloseTo(2, 6);
});

test("B: two bodies fit on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "lens");
  await page.getByRole("button", { name: "加入第二質點" }).click();
  for (const name of ["角位移與弧長", "週期與頻率", "角速度與切線速率", "向心加速度", "速度變化量"]) {
    await page.getByRole("button", { name }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test("B: the wording switches between formal terms and plain language, numbers unchanged", async ({ page }) => {
  await open(page, "lens");
  await page.getByRole("button", { name: "角速度與切線速率" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("角速度與切線速率");
  await page.getByRole("button", { name: "白話" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("多快、往哪走");
  await expect(page.getByTestId("eq")).toContainText("2.00 m/s = 2.00 m × 1.00 rad/s");
});

test("B single variable: one control, and the table says what is set, held and following", async ({ page }) => {
  await open(page, "lens");
  await page.getByRole("button", { name: "單一變因" }).click();
  const row = (k: string) => page.getByTestId(`var-${k}`).locator("td");
  await expect(page.getByRole("slider")).toHaveCount(1);
  // ω doubled at R = 2 m: v ×2, a ×4, T ×½.
  await page.getByRole("slider").fill("2");
  await expect(row("v")).toHaveText(["2.00", "4.00", "2.00"]);
  await expect(row("a")).toHaveText(["2.00", "8.00", "4.00"]);
  await expect(row("T")).toHaveText(["6.28", "3.14", "0.50"]);
  await expect(page.getByTestId("var-R")).toHaveAttribute("data-role", "held");
  await expect(page.getByTestId("measure")).toHaveText("經過 1.00 s，角位移 2.00 rad");
  // R ×1.5 at fixed ω, then at fixed v.
  await page.getByRole("button", { name: "半徑 R" }).click();
  await page.getByRole("slider").fill("3");
  await expect(row("v")).toHaveText(["2.00", "3.00", "1.50"]);
  await expect(row("T")).toHaveText(["6.28", "6.28", "1.00"]);
  await page.getByRole("button", { name: "固定 切線速率 v" }).click();
  await page.getByRole("slider").fill("3");
  await expect(row("v")).toHaveText(["2.00", "2.00", "1.00"]);
  await expect(row("a")).toHaveText(["2.00", "1.33", "0.67"]);
  // Arc length is R Δθ.
  await page.getByRole("button", { name: "弧長 s" }).click();
  await page.getByRole("slider").fill("4");
  await expect(row("theta")).toHaveText(["1.00", "2.00", "2.00"]);
});
