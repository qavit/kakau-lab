import { expect, test, type Page } from "@playwright/test";

/* The two UCM exploration prototypes. Expected numbers are worked out here by hand, not by calling the model. */

async function open(page: Page, name: "race" | "lens") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/circular-motion/explore/${name}`);
  await page.locator("main[data-interactive]").waitFor();
}
/** B opens on the concept view; most of its older behaviour lives in free exploration. */
async function openFree(page: Page) {
  await open(page, "lens");
  await page.getByRole("button", { name: "自由探索" }).click();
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
  await openFree(page);
  await page.getByTestId("body-0").focus();
  for (let i = 0; i < 18; i++) await page.keyboard.press("ArrowLeft"); // 90°
  await expect(page.getByTestId("eq")).toContainText("3.14 m = 2.00 m × 1.57");
  await expect(page.getByTestId("theta")).toContainText("1.57 rad");
  await page.getByRole("button", { name: "設定" }).click();
  await page.getByRole("radio", { name: "度", exact: true }).check();
  await expect(page.getByTestId("theta")).toContainText("90°");
});

test("B: each lens shows its own relation, with consistent numbers", async ({ page }) => {
  await openFree(page);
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
  await openFree(page);
  await page.getByRole("button", { name: "角速度與切線速率" }).click();
  const box = (await page.getByTestId("body-0").locator("circle").last().boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  // Drag along the orbit, whatever phase the body is in: a fixed screen direction is radial at some instants and
  // turns nothing. Screen angles grow clockwise, so this flick must give a negative angular velocity.
  const centre = (await page.getByTestId("body-0").locator("xpath=../*[name()='circle'][1]").boundingBox())!;
  const [cx, cy] = [centre.x + centre.width / 2, centre.y + centre.height / 2];
  const [radius, from] = [Math.hypot(x - cx, y - cy), Math.atan2(y - cy, x - cx)];
  for (let i = 1; i <= 8; i++) { await page.mouse.move(cx + radius * Math.cos(from + i * 0.12), cy + radius * Math.sin(from + i * 0.12)); await page.waitForTimeout(16); }
  await page.mouse.up();
  await expect(page.getByLabel("角速度 ω（正為逆時針）", { exact: true })).toHaveValue(/^-/);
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
  await openFree(page);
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
  await openFree(page);
  await page.getByRole("button", { name: "速度變化量" }).click();
  const radius = () => page.getByTestId("hodo-0").locator("circle").getAttribute("r").then(Number);
  const before = await radius();
  await page.getByLabel("角速度 ω（正為逆時針）", { exact: true }).fill("2");
  expect((await radius()) / before).toBeCloseTo(2, 6);
});

test("B: two bodies fit on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFree(page);
  await page.getByRole("button", { name: "加入第二質點" }).click();
  for (const name of ["角位移與弧長", "週期與頻率", "角速度與切線速率", "向心加速度", "速度變化量"]) {
    await page.getByRole("button", { name }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

/** Set the shared clock; scrubbing also pauses it. */
const seek = (page: Page, t: number) => page.getByLabel("時間 t", { exact: true }).fill(String(t));
const slider = (page: Page, name: string) => page.getByLabel(name, { exact: true });
const openPanel = (page: Page, name: "大小與關係比較" | "圖形與推導分析") => page.getByRole("button", { name }).click();
const back = (page: Page) => page.getByRole("button", { name: "返回" }).click();

test("concept Δθ: arc over radius, signed, beyond a full turn, with no angular velocity", async ({ page }) => {
  await open(page, "lens");
  await expect(page.getByRole("slider")).toHaveCount(3); // R, Δθ and the arc length s
  await expect(page.locator("main")).not.toContainText("角速度 ω");
  await slider(page, "角位移 Δθ（正為逆時針）").fill("4");
  // R = 2 m, Δθ = 4 rad: s = 8 m.
  await expect(page.getByTestId("definition")).toContainText("8.00 m2.00 m");
  await expect(page.getByTestId("dtheta")).toContainText("4.00 rad = 229°");
  await slider(page, "角位移 Δθ（正為逆時針）").fill("-12");
  // More than one turn clockwise; the arc length stays positive (24 m).
  await expect(page.getByTestId("dtheta")).toContainText("-12.00 rad");
  await expect(page.getByTestId("definition")).toContainText("24.00 m2.00 m");
});

test("concept ω: the ratio holds for any interval, and an empty interval has none", async ({ page }) => {
  await open(page, "lens");
  await page.getByRole("button", { name: "角速度", exact: true }).click();
  await slider(page, "角速度 ω（正為逆時針）").fill("1.5");
  await seek(page, 6);
  await expect(page.getByTestId("ratio")).toHaveText("1.50 rad/s");
  await page.getByTestId("dt").click();
  await slider(page, "觀察起點 t₁").fill("4");
  await expect(page.getByTestId("definition")).toContainText("3.00 rad2.00 s");
  await expect(page.getByTestId("ratio")).toHaveText("1.50 rad/s");
  await slider(page, "觀察起點 t₁").fill("6");
  await expect(page.getByTestId("ratio")).toContainText("沒有定義");
});

test("concept T and f: cycles counted in the window, and rest has no period", async ({ page }) => {
  await open(page, "lens");
  await page.getByRole("button", { name: "週期與頻率" }).click();
  await seek(page, 8);
  await openPanel(page, "大小與關係比較");
  await expect(page.getByTestId("cycle-1")).toContainText("N = 8.00，f = N/Δt = 1.000 Hz");
  await expect(page.getByTestId("cycle-4")).toContainText("N = 2.00，f = N/Δt = 0.250 Hz");
  await back(page);
  await page.getByRole("button", { name: "靜止" }).click();
  await expect(page.getByTestId("cycle-own")).toContainText("N = 0，f = 0");
});

test("explanation mode marks terms only when on, and keeps the formal name", async ({ page }) => {
  await open(page, "lens");
  await expect(page.locator("[data-term]")).toHaveCount(0);
  await page.getByRole("button", { name: "解說", exact: true }).click();
  await page.getByRole("button", { name: "解說：角位移" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "角位移的說明" })).toContainText("Δθ = θ₂ − θ₁");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.locator('.ex-def-card [data-term="s"]').first().click();
  await expect(page.getByRole("dialog", { name: "弧長的說明" })).toBeVisible();
  await page.getByRole("button", { name: "解說", exact: true }).click();
  await expect(page.locator("[data-term]")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("phone: concept views and explanations fit", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "lens");
  await page.getByRole("button", { name: "解說", exact: true }).click();
  for (const name of ["角位移與弧度", "角速度", "週期與頻率", "切線速率與速度", "加速度"]) {
    await page.getByRole("button", { name, exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  await page.getByRole("button", { name: "週期與頻率" }).click();
  await page.locator('.ex-def-card [data-term="f"]').first().click();
  const box = (await page.getByRole("dialog").boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
});

test("concept v: path over time, and v proportional to R at one ω", async ({ page }) => {
  await open(page, "lens");
  await page.getByRole("button", { name: "切線速率與速度" }).click();
  await slider(page, "角速度 ω（正為逆時針）").fill("-1.5");
  await seek(page, 4);
  // R = 2 m, |ω| = 1.5 rad/s: 12 m in 4 s, v = 3 m/s; rotation sense does not change the speed.
  await expect(page.getByTestId("definition")).toContainText("12.00 m4.00 s");
  await expect(page.getByTestId("ratio")).toHaveText("3.00 m/s");
  await openPanel(page, "大小與關係比較");
  await expect(page.getByTestId("radius-3")).toHaveText("v = 4.50 m/s");
});

test("concept a: the average approaches the instantaneous value, and vanishes over one period", async ({ page }) => {
  await open(page, "lens");
  await page.getByRole("button", { name: "加速度", exact: true }).click();
  const dt = slider(page, "時間間隔 Δt（起點是時間軸上的 t）");
  // R = 2, ω = 1.5: |Δv| = 2·3·sin 0.75 = 4.09 over 1 s; a = Rω² = 4.50.
  await expect(page.getByTestId("abar-value")).toHaveText("4.09 m/s²");
  await expect(page.getByTestId("a-value")).toHaveText("4.50 m/s²");
  await dt.fill("0.05");
  await expect(page.getByTestId("abar-value")).toHaveText("4.50 m/s²");
  await dt.fill("0");
  await expect(page.getByTestId("abar-value")).toContainText("沒有定義");
  // Same v = 3 m/s: a = 9 / R. Same ω = 1.5: a = 2.25 R.
  await openPanel(page, "大小與關係比較");
  await expect(page.getByTestId("same-v-3")).toContainText("a = 3.00 m/s²");
  await expect(page.getByTestId("same-w-3")).toContainText("a = 6.75 m/s²");
  await back(page);
  await slider(page, "角速度 ω（正為逆時針）").fill("0");
  await expect(page.getByTestId("a-value")).toHaveText("0.00 m/s²");
});

test("the angle arrow turns through exactly Δθ, and the card stays on screen", async ({ page }) => {
  await open(page, "lens");
  const arrow = page.getByTestId("angle-arrow").first();
  await expect(arrow).toHaveAttribute("data-sweep", "2.000");
  await slider(page, "角位移 Δθ（正為逆時針）").fill("9");
  await expect(arrow).toHaveAttribute("data-sweep", "9.000");
  await page.getByRole("button", { name: "解說", exact: true }).click();
  await expect(page.getByRole("status")).toBeVisible();
  await page.locator('.ex-def-card [data-term="R"]').first().click();
  const card = (await page.getByRole("dialog").boundingBox())!;
  const panel = (await page.locator(".ex-def-card").boundingBox())!;
  expect(card.x).toBeGreaterThanOrEqual(panel.x - 0.5);
  expect(card.x + card.width).toBeLessThanOrEqual(panel.x + panel.width + 0.5);
  await expect(page.getByRole("status")).toHaveCount(0, { timeout: 5000 });
});

test("concept ω is drawn: one slice per second, and the graph is there", async ({ page }) => {
  await open(page, "lens");
  await page.getByRole("button", { name: "角速度", exact: true }).click();
  await page.getByRole("button", { name: "設定" }).click();
  await page.getByRole("radio", { name: "每秒色帶" }).check();
  await page.keyboard.press("Escape");
  await slider(page, "角速度 ω（正為逆時針）").fill("1");
  await seek(page, 4);
  await expect(page.getByTestId("second-slice")).toHaveCount(4);
  // At 3 rad/s one turn lasts 2.09 s: only the slices of the last turn are kept.
  await slider(page, "角速度 ω（正為逆時針）").fill("3");
  await expect(page.getByTestId("second-slice")).toHaveCount(3);
  await slider(page, "角速度 ω（正為逆時針）").fill("0");
  await expect(page.getByTestId("second-slice")).toHaveCount(0);
  await openPanel(page, "圖形與推導分析");
  await expect(page.getByTestId("angle-graph")).toBeVisible();
});

test("every view loads without console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page, "lens");
  for (const name of ["角位移與弧度", "角速度", "週期與頻率", "切線速率與速度", "加速度"]) await page.getByRole("button", { name, exact: true }).click();
  await open(page, "race");
  expect(errors).toEqual([]);
});

test("quantity symbols use the math face, units do not, and figure labels stay drawn", async ({ page }) => {
  await open(page, "lens");
  const inDefinition = page.locator(".ex-def-card var.ex-sym");
  await expect(inDefinition.filter({ hasText: "θ" }).first()).toHaveCSS("font-style", "italic");
  await expect(inDefinition.filter({ hasText: "Δ" }).first()).toHaveCSS("font-style", "normal");
  await expect(inDefinition.filter({ hasText: /^m$/ })).toHaveCount(0);
  for (const name of ["角速度", "週期與頻率", "切線速率與速度", "加速度"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.locator("svg var")).toHaveCount(0);
  }
  await openFree(page);
  for (const name of ["角位移與弧長", "週期與頻率", "角速度與切線速率", "向心加速度", "速度變化量"]) {
    await page.getByRole("button", { name }).click();
    await expect(page.locator("svg var")).toHaveCount(0);
    await expect(page.locator(".ex-stage svg text", { hasText: /^R$/ })).toHaveCount(1);
  }
});

test("concept ω as an arrow: the arrow is one second of turning, and the choice of view is kept", async ({ page }) => {
  await open(page, "lens");
  await page.getByRole("button", { name: "角速度", exact: true }).click();
  const arrow = page.locator(".ex-stage").getByTestId("omega-arrow");
  await slider(page, "角速度 ω（正為逆時針）").fill("2.5");
  // The particle and its angular displacement stay in the figure with the arrow.
  await seek(page, 1);
  await expect(page.locator(".ex-stage").getByTestId("angle-arrow")).toHaveAttribute("data-sweep", "2.500");
  await expect(arrow).toHaveAttribute("data-sweep", "2.50");
  await slider(page, "角速度 ω（正為逆時針）").fill("-0.5");
  await expect(arrow).toHaveAttribute("data-sweep", "-0.50");
  await slider(page, "角速度 ω（正為逆時針）").fill("0");
  await expect(arrow).toHaveCount(0);
  await expect(page.getByTestId("second-slice")).toHaveCount(0);
  await page.getByRole("button", { name: "設定" }).click();
  await page.getByRole("radio", { name: "每秒色帶" }).check();
  await expect(page.locator(".ex-stage").getByTestId("omega-arrow")).toHaveCount(0);
  await page.reload();
  await page.locator("main[data-interactive]").waitFor();
  await page.getByRole("button", { name: "設定" }).click();
  await expect(page.getByRole("radio", { name: "每秒色帶" })).toBeChecked();
});

test("a figure zooms, pans, returns home and fills the screen", async ({ page }) => {
  await open(page, "lens");
  const svg = page.locator(".ex-viewer > svg");
  const home = "-4.2 -4.2 8.4 8.4";
  await expect(svg).toHaveAttribute("viewBox", home);
  await page.getByRole("button", { name: "放大" }).click();
  await expect(svg).toHaveAttribute("viewBox", "-3 -3 6 6");
  const box = (await svg.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 90, box.y + 30, { steps: 5 });
  await page.mouse.up();
  await expect(svg).not.toHaveAttribute("viewBox", "-3 -3 6 6");
  await page.getByRole("button", { name: "回預設視角" }).click();
  await expect(svg).toHaveAttribute("viewBox", home);
  await page.getByRole("button", { name: "全螢幕", exact: true }).click();
  const full = (await page.locator(".ex-viewer").boundingBox())!;
  expect(full.width).toBeGreaterThanOrEqual(page.viewportSize()!.width - 1);
  await page.getByRole("button", { name: "離開全螢幕" }).click();
  await expect(page.locator(".ex-viewer.is-full")).toHaveCount(0);
});

test("explanatory sentences appear only in Explanation Mode", async ({ page }) => {
  await open(page, "lens");
  await page.getByRole("button", { name: "角速度", exact: true }).click();
  const sentence = page.getByText("扇形是時間間隔內的角位移");
  await expect(sentence).toHaveCount(0);
  await page.getByRole("button", { name: "解說", exact: true }).click();
  await expect(sentence).toBeVisible();
});

test("gesture help appears beside what is pointed at, until the gesture has been made", async ({ page }) => {
  await openFree(page);
  await expect(page.getByText("拖曳質點改變角位置")).toHaveCount(0);
  await expect(page.getByTestId("coach")).toHaveCount(0);
  const body = () => page.getByTestId("body-0").locator("circle").last();
  await body().hover();
  await expect(page.getByTestId("coach")).toHaveText("拖曳移動　快撥改角速度");
  const box = (await body().boundingBox())!;
  await page.mouse.down();
  await page.mouse.move(box.x - 60, box.y - 120, { steps: 8 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await body().hover();
  await expect(page.getByTestId("coach")).toHaveCount(0);
  // Explanation Mode brings it back.
  await page.getByRole("button", { name: "解說", exact: true }).click();
  await body().hover();
  await expect(page.getByTestId("coach")).toBeVisible();
});

test("the angle unit is chosen in settings and applies to angles and angular velocities", async ({ page }) => {
  await open(page, "lens");
  await page.getByRole("button", { name: "角速度", exact: true }).click();
  await seek(page, 2);
  const now = page.getByTestId("now");
  await expect(now).toContainText("2.00 rad");
  await page.getByRole("button", { name: "設定" }).click();
  await page.getByRole("radio", { name: "度", exact: true }).check();
  await expect(now).toContainText("115°");
  await expect(now).not.toContainText("rad");
  await expect(page.getByTestId("ratio")).toContainText("°/s");
  await openPanel(page, "大小與關係比較");
  await expect(page.getByTestId("own-dial")).toContainText("每秒 57°");
});

test("the lap arc runs from where timing started to the particle", async ({ page }) => {
  await openFree(page);
  await page.getByRole("button", { name: "週期與頻率" }).last().click();
  // Moving the particle restarts timing there: the start mark follows it and no arc is left behind.
  await page.getByTestId("body-0").focus();
  for (let i = 0; i < 18; i++) await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("lap-arc")).toHaveCount(0);
  await expect(page.getByTestId("lap-start")).toHaveAttribute("x1", /^-?0(\.0+)?$/);
  await page.getByRole("button", { name: "逐步 0.1 s" }).click();
  await expect(page.getByTestId("lap-arc")).toBeVisible();
});

test("degrees apply everywhere angles are written: sliders, ratios, graph and comparisons", async ({ page }) => {
  await open(page, "lens");
  await page.getByRole("button", { name: "設定" }).click();
  await page.getByRole("radio", { name: "度", exact: true }).check();
  await page.keyboard.press("Escape");
  await expect(slider(page, "角位移 Δθ（正為逆時針）")).toHaveAttribute("aria-valuetext", "115°");
  await expect(page.getByTestId("dtheta")).toContainText("115° = 2.00 rad");
  await page.getByRole("button", { name: "角速度", exact: true }).click();
  await seek(page, 2);
  await expect(slider(page, "角速度 ω（正為逆時針）")).toHaveAttribute("aria-valuetext", "57°/s");
  await expect(page.getByTestId("ratio")).toHaveText("57.3°/s");
  await openPanel(page, "圖形與推導分析");
  await expect(page.getByTestId("angle-graph")).toContainText("θ（°）");
  await back(page);
  await openPanel(page, "大小與關係比較");
  await expect(page.getByTestId("own-dial")).toContainText("57.3°/s");
  await back(page);
  await page.getByRole("button", { name: "自由探索" }).click();
  await expect(slider(page, "角速度 ω（正為逆時針）")).toHaveAttribute("aria-valuetext", /°\/s$/);
});

test("the radius handle appears only while the orbit is pointed at, focused, or explained", async ({ page }) => {
  await openFree(page);
  const handle = page.getByTestId("handle-0");
  await expect(handle).toHaveAttribute("opacity", "0");
  await handle.hover({ force: true });
  await expect(handle).toHaveAttribute("opacity", "1");
  await page.mouse.move(2, 2);
  await expect(handle).toHaveAttribute("opacity", "0");
  await page.getByTestId("body-0").focus();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByTestId("ring-0")).toBeFocused();
  await expect(handle).toHaveAttribute("opacity", "1");
  await page.getByRole("button", { name: "解說", exact: true }).click();
  await expect(handle).toHaveAttribute("opacity", "1");
});
