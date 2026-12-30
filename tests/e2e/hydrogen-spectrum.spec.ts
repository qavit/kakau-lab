import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PATH = "/chemistry/hydrogen-spectrum";
const EN = `/en${PATH}`;

const ready = async (page: Page, path = PATH) => {
  await page.goto(path);
  await expect(page.locator("[data-line]").first()).toBeAttached();
  await expect(page.locator("[data-arrow]").first()).toBeAttached();
};

/** What each view says is selected, and where the marker and the lines are drawn. */
const read = (page: Page) => page.evaluate(() => {
  const marker = document.querySelector<SVGElement>("[data-testid=spectrum-marker]");
  return {
    title: document.querySelector("[data-testid=transition]")!.textContent!.trim(),
    arrow: Number(document.querySelector<SVGElement>("[data-testid=levels] [data-on]")?.dataset.arrow),
    marker: marker ? Number(marker.dataset.x) : null,
    width: document.querySelector("[data-testid=spectrum]")!.getBoundingClientRect().width,
    lines: [...document.querySelectorAll<SVGElement>("[data-line]")].map((l) => [Number(l.dataset.line), Number(l.getAttribute("x1"))]),
    sliders: [...document.querySelectorAll("[role=slider]")].map((e) => Number(e.getAttribute("aria-valuenow"))),
  };
});

/** The spectrum, the level diagram and the readout all show `upper`, and its line is in view under the marker. */
async function agree(page: Page, upper?: number) {
  const now = await read(page);
  const n = upper ?? now.arrow;
  expect(now.arrow).toBe(n);
  expect(now.sliders).toEqual([n, n]);
  expect(now.title).toMatch(new RegExp(`\\b${n}\\b`));
  expect(now.marker).toBeCloseTo(now.lines.find(([line]) => line === n)![1], 1);
  expect(now.marker!).toBeGreaterThanOrEqual(-1);
  expect(now.marker!).toBeLessThanOrEqual(now.width + 1);
  return now;
}

/** Everything a share link, the other language or the Back button must bring back. */
const view = (page: Page) => page.evaluate(() => ({
  upper: document.querySelector("[role=slider]")!.getAttribute("aria-valuenow"),
  title: document.querySelector("[data-testid=transition]")!.textContent!.trim(),
  scale: document.querySelector("[data-testid=scale]")!.textContent!.replace("All", "全系"),
  pressed: [...document.querySelectorAll("[data-testid=workspace] [aria-pressed]")].map((b) => b.getAttribute("aria-pressed")).join(),
  lines: [...document.querySelectorAll("[data-line]")].map((l) => Math.round(Number(l.getAttribute("x1")))),
}));
async function expectSameView(page: Page, before: Awaited<ReturnType<typeof view>>) {
  await expect.poll(async () => (await view(page)).lines.length).toBe(before.lines.length);
  const after = await view(page);
  expect({ ...after, lines: 0 }).toEqual({ ...before, lines: 0 });
  after.lines.forEach((x, i) => expect(Math.abs(x - before.lines[i])).toBeLessThanOrEqual(1));
}

const setMode = (page: Page, mode: string) => page.addInitScript((m) => localStorage.setItem("mode", m), mode);

/** A setup in which nothing is at its default. */
async function unusual(page: Page) {
  await page.getByRole("button", { name: /帕申系/ }).click();
  await page.getByRole("button", { name: /放大 n ≥/ }).click();
  await page.getByRole("button", { name: "吸收", exact: true }).click();
  await page.getByRole("button", { name: "光子能量", exact: true }).click();
  await page.getByTestId("spectrum").press("ArrowLeft");
}

test("the spectrum and the level diagram drive each other by click and drag @cross-browser", async ({ page }) => {
  await ready(page);
  const start = await agree(page, 3);
  const strip = (await page.getByTestId("spectrum").boundingBox())!, levels = (await page.getByTestId("levels").boundingBox())!;
  await page.mouse.click(strip.x + start.lines.find(([n]) => n === 4)![1] + 5, strip.y + 90);
  await agree(page, 4);
  const y = async (n: number) => levels.y + Number(await page.locator(`[data-level="${n}"]`).first().getAttribute("y1"));
  await page.mouse.click(levels.x + 100, await y(5));
  await agree(page, 5);
  await expect(page.getByTestId("wavelength")).toContainText("434.17");

  const seen = new Set<number>();
  await page.mouse.move(strip.x + strip.width * 0.95, strip.y + 90);
  await page.mouse.down();
  for (let i = 0; i <= 20; i += 1) { await page.mouse.move(strip.x + strip.width * (0.95 - 0.04 * i), strip.y + 90); seen.add((await agree(page)).arrow); }
  await page.mouse.up();
  expect(seen.size).toBeGreaterThanOrEqual(5);
  seen.clear();
  const [from, to] = [await y(3), await y(9)];
  await page.mouse.move(levels.x + 140, from);
  await page.mouse.down();
  for (let i = 0; i <= 20; i += 1) { await page.mouse.move(levels.x + 140, from + ((to - from) * i) / 20); seen.add((await agree(page)).arrow); }
  await page.mouse.up();
  expect(seen.size).toBeGreaterThanOrEqual(5);

  // The whole-atom column and the overview change series.
  await page.mouse.click(levels.x + 35, levels.y + levels.height - 16);
  await expect(page.getByRole("button", { name: /來曼系/ })).toHaveAttribute("aria-pressed", "true");
});

test("the default view draws five lines and five arrows, each with a button to change the upper level beside it @cross-browser", async ({ page }) => {
  await ready(page);
  await expect(page.locator("[data-line]")).toHaveCount(5);
  await expect(page.locator("[data-arrow]")).toHaveCount(5);
  await expect(page.getByTestId("transition")).toHaveText(/n = 3\s*→\s*n = 2/);
  await page.getByRole("button", { name: /較高的上能階/ }).click();
  await agree(page, 4);
  await page.getByRole("button", { name: "吸收", exact: true }).click();
  await expect(page.getByTestId("transition")).toHaveText(/n = 2\s*→\s*n = 4/);
  await page.getByRole("button", { name: /放大 n ≥ 8/ }).click();
  expect(await page.locator("[data-line]").count()).toBeGreaterThan(5);
});

test("while zoomed, a line chosen outside the view is brought into view, by every route and on both axes", async ({ page }) => {
  await ready(page);
  for (const axis of ["真空波長", "光子能量"]) {
    await page.getByRole("button", { name: "重設" }).click();
    await page.getByRole("button", { name: axis, exact: true }).click();
    await page.getByRole("button", { name: /放大 n ≥/ }).click();
    // The button may be gone now; focus carries on in the spectrum.
    await expect(page.getByTestId("spectrum")).toBeFocused();
    await agree(page);
    await page.keyboard.press("Home");
    await agree(page, 3);
    await page.keyboard.press("End");
    await agree(page, 60);
    // The arrow of n = 4 in the level diagram.
    await page.locator('[data-arrow="4"] line').first().click({ force: true });
    await agree(page, 4);
    await page.getByRole("button", { name: /較高的上能階/ }).click();
    await agree(page, 5);
    // Panned away on purpose: the selection stays, and a button leads back.
    await page.getByTestId("spectrum").focus();
    for (let i = 0; i < 12; i += 1) await page.keyboard.press("Shift+ArrowLeft");
    expect((await read(page)).marker).toBeNull();
    await page.getByRole("button", { name: /回到 Hγ/ }).click();
    await agree(page, 5);
  }
});

test("every series, axis, process and level agree in all views", async ({ page }) => {
  test.setTimeout(60_000);
  await ready(page);
  for (const series of ["來曼", "巴耳末", "帕申", "布拉克", "蒲芬德"]) for (const axis of ["真空波長", "光子能量"]) for (const process of ["放射", "吸收"]) {
    await page.getByRole("button", { name: new RegExp(`${series}系`) }).click();
    await page.getByRole("button", { name: axis, exact: true }).click();
    await page.getByRole("button", { name: process, exact: true }).click();
    for (const key of ["Home", "PageUp", "End"]) { await page.getByTestId("levels").press(key); await agree(page); }
  }
});

test("switching the axis keeps the selection and the zoom, with high energy on the left on both", async ({ page }) => {
  await ready(page);
  await page.getByTestId("spectrum").press("ArrowLeft");
  await page.getByRole("button", { name: "放大", exact: true }).click();
  const scale = await page.getByTestId("scale").textContent();
  for (const axis of ["光子能量", "真空波長"]) {
    await page.getByRole("button", { name: axis, exact: true }).click();
    const now = await agree(page, 4);
    expect(await page.getByTestId("scale").textContent()).toBe(scale);
    const x = [...now.lines].sort((a, b) => a[0] - b[0]).map(([, at]) => at);
    expect(x).toEqual([...x].sort((a, b) => b - a));
  }
});

test("keyboard: zoom, pan, reset the view, and full screen that Escape leaves", async ({ page }) => {
  await ready(page);
  await page.getByTestId("levels").focus();
  await page.keyboard.press("+");
  await expect(page.getByTestId("lens")).toBeVisible();
  await expect(page.getByTestId("scale")).toHaveText(/×2/);
  await page.keyboard.press("0");
  await expect(page.getByTestId("scale")).toHaveText("全系");
  await page.getByRole("button", { name: "全螢幕", exact: true }).press("Enter");
  const box = (await page.getByTestId("workspace").boundingBox())!;
  expect([box.x, box.y, box.width]).toEqual([0, 0, await page.evaluate(() => innerWidth)]);
  await page.getByTestId("spectrum").press("ArrowLeft");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "全螢幕", exact: true })).toBeVisible();
  await agree(page, 4);
});

test("full screen still fills the window when the browser refuses it", async ({ page }) => {
  await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error("refused")); });
  await ready(page);
  await page.getByRole("button", { name: "全螢幕", exact: true }).click();
  expect((await page.getByTestId("workspace").boundingBox())!.y).toBe(0);
  await page.getByRole("button", { name: "離開全螢幕" }).click();
  await agree(page, 3);
});

test("a shared link rebuilds the view in a clean browser, and reset clears it @cross-browser", async ({ page, browser, baseURL }) => {
  await ready(page);
  await unusual(page);
  const before = await view(page);
  await page.getByRole("button", { name: "分享" }).click();
  await expect(page).toHaveURL(/\?s=/);
  const viewport = page.viewportSize()!;
  const clean = await browser.newContext({ viewport, baseURL });
  const other = await clean.newPage();
  await ready(other, page.url());
  await expectSameView(other, before);
  await other.getByRole("button", { name: "重設" }).click();
  await expect(other).not.toHaveURL(/\?s=/);
  await agree(other, 3);
  await clean.close();
});

test("links: made before versions were recorded, by another version, and damaged", async ({ page }) => {
  const encode = (data: object) => Buffer.from(JSON.stringify(data)).toString("base64url");
  const old = { v: 1, lower: 3, upper: 5, process: "emission", axis: "wavelength", window: null };
  await ready(page, `${PATH}?s=${encode(old)}`);
  await agree(page, 5);
  await expect(page.getByTestId("share-status")).toHaveText("");
  for (const [text, message] of [[encode({ ...old, model: "hydrogen-fine-2" }), "其他版本"], ["broken", "無法讀取"]]) {
    await ready(page, `${PATH}?s=${text}`);
    await expect(page.getByTestId("share-status")).toContainText(message);
    await agree(page, 3);
  }
});

test("the orbital page and Back keep the view @cross-browser", async ({ page }) => {
  await ready(page);
  await unusual(page);
  const before = await view(page);
  await page.getByRole("link", { name: /軌域形狀/ }).filter({ visible: true }).click();
  await page.waitForURL(/\/chemistry\/orbitals/);
  await page.goBack();
  await expect(page.locator("[data-line]").first()).toBeAttached();
  await expectSameView(page, before);
});

test("English: complete, and changing language keeps the view", async ({ page }) => {
  await ready(page);
  await unusual(page);
  const before = await view(page);
  await page.getByRole("link", { name: "English version" }).click();
  await page.waitForURL(/\/en\/chemistry\/hydrogen-spectrum\?s=/);
  await expect(page.locator("[data-line]").first()).toBeAttached();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expectSameView(page, before);

  await page.locator(".sx-theory summary").click();
  await page.getByRole("button", { name: "Explain" }).click();
  const chinese = () => page.locator("main").evaluate((main) => {
    const names = [...main.querySelectorAll("[aria-label], [title], [aria-valuetext]")].flatMap((e) => ["aria-label", "title", "aria-valuetext"].map((a) => e.getAttribute(a) ?? ""));
    return [...(main as HTMLElement).innerText.split("\n"), ...[...main.querySelectorAll("svg text")].map((t) => t.textContent!), ...names].filter((t) => /[\u4e00-\u9fff]/.test(t));
  });
  // The language link itself, and its name, are the only Chinese on the page.
  expect((await chinese()).filter((t) => !["中", "中文版"].includes(t))).toEqual([]);
  const terms = page.locator("[data-term]").filter({ visible: true });
  for (const key of new Set(await terms.evaluateAll((all) => all.map((t) => t.getAttribute("data-term")!)))) {
    await terms.and(page.locator(`[data-term=${key}]`)).first().click();
    await expect(page.locator(".sx-explain")).not.toContainText(/[\u4e00-\u9fff]/);
    await page.keyboard.press("Escape");
  }
});

test("all 13 explanations open inside the window and close with Escape or the button", async ({ page }) => {
  await ready(page);
  await page.getByRole("button", { name: "解說" }).click();
  const terms = page.locator("[data-term]").filter({ visible: true });
  const keys = new Set(await terms.evaluateAll((all) => all.map((t) => t.getAttribute("data-term")!)));
  expect(keys.size).toBe(13);
  const card = page.locator(".sx-explain");
  const { width, height } = page.viewportSize()!;
  let i = 0;
  for (const key of keys) {
    await terms.and(page.locator(`[data-term=${key}]`)).first().click();
    const box = (await card.boundingBox())!;
    expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height).toBe(true);
    if (i++ % 2) await page.keyboard.press("Escape"); else await card.getByRole("button", { name: "關閉" }).click();
    await expect(card).toHaveCount(0);
  }
});

test("no line is drawn stronger than another, in colour or in greyscale", async ({ page }) => {
  await ready(page);
  const shapes = () => page.locator("[data-line]").evaluateAll((all) => [...new Set(all.map((l) => [l.getAttribute("y1"), l.getAttribute("y2"), getComputedStyle(l).strokeWidth, getComputedStyle(l).strokeOpacity].join()))]);
  expect(await shapes()).toHaveLength(1);
  await expect(page.getByTestId("hues")).toBeHidden();
  await expect(page.getByTestId("region")).toContainText("可見光（紅）");
  await page.getByRole("button", { name: /^外觀/ }).click();
  await page.getByRole("button", { name: "黑白灰階", exact: true }).click();
  expect(await shapes()).toHaveLength(1);
  // One grey for all of them, and the colour words in their place.
  expect(await page.locator("[data-line]").evaluateAll((all) => new Set(all.map((l) => getComputedStyle(l).stroke)).size)).toBe(1);
  await expect(page.getByTestId("hues")).toContainText("紅");
});

test("the footer states the model, its version and its limits", async ({ page }) => {
  await ready(page);
  await page.locator(".sx-theory summary").click();
  await expect(page.getByTestId("model-version")).toContainText("hydrogen-gross-1");
  for (const text of ["約化質量", "里德伯公式", "真空與空氣", "位置不是強度", "選擇定則", "精細結構", "連續區", "16 條譜線", "原子軌域探索器"]) await expect(page.locator(".sx-theory")).toContainText(text);
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
});

for (const mode of ["light", "dark", "mono"]) for (const path of [PATH, EN]) {
  test(`axe: ${mode} ${path} @a11y`, async ({ page }) => {
    await setMode(page, mode);
    await ready(page, path);
    const check = async () => expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} ${n.any[0]?.message ?? ""}`).join("; ")}`)).toEqual([]);
    await check();
    await page.locator("button", { hasText: "≥" }).click();
    await page.locator(".sx-theory summary").click();
    await page.getByRole("button", { name: /^(解說|Explain)$/ }).click();
    await page.locator("[data-term=limit]").first().click();
    await page.waitForTimeout(300);
    await check();
  });
}

const SIZES = [[1440, 900], [1366, 768], [1280, 720], [1024, 768], [768, 1024], [390, 844], [360, 800], [320, 640]] as const;
test("no sideways overflow, and both figures are on the first screen, at every size and in both languages", async ({ page }) => {
  test.setTimeout(90_000);
  for (const path of [PATH, EN]) for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await ready(page, path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} ${width}`).toBeLessThanOrEqual(0);
    const levels = (await page.getByTestId("levels").boundingBox())!;
    expect(levels.height, `${path} ${width}`).toBeGreaterThan(190);
    expect(levels.y + levels.height, `${path} ${width}`).toBeLessThanOrEqual(height + (width < 640 ? 4 : 0));
    const overlaps = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll("[data-testid=spectrum] text, [data-testid=levels] text")].filter((t) => t.getClientRects().length).map((t) => [t.textContent, t.getBoundingClientRect()] as const);
      return boxes.flatMap(([a, p], i) => boxes.slice(i + 1).filter(([, q]) => p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 4 && q.top < p.bottom - 4).map(([b]) => `${a} × ${b}`));
    });
    expect(overlaps, `${path} ${width}`).toEqual([]);
  }
});

test("text at 200% still fits sideways", async ({ page }) => {
  for (const [width, path] of [[1280, PATH], [1280, EN], [390, PATH], [390, EN]] as const) {
    await page.setViewportSize({ width, height: 844 });
    await ready(page, path);
    await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), { message: `${path} ${width}` }).toBeLessThanOrEqual(0);
  }
});

test("phone: finger drag selects, pinch zooms both figures and keeps the selection, targets are 44 px @mobile", async ({ page }) => {
  await ready(page);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", points: number[][]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  const strip = (await page.getByTestId("spectrum").boundingBox())!;
  const at = strip.y + 80;
  await touch("touchStart", [[strip.x + strip.width - 20, at]]);
  for (let i = 1; i <= 20; i += 1) await touch("touchMove", [[strip.x + strip.width - 20 - 11 * i, at]]);
  await touch("touchEnd", []);
  const chosen = (await agree(page)).arrow;
  expect(chosen).toBeGreaterThan(3);
  const x = strip.x + 80;
  await touch("touchStart", [[x - 15, at], [x + 15, at]]);
  for (let i = 1; i <= 15; i += 1) await touch("touchMove", [[x - 15 - 2 * i, at], [x + 15 + 6 * i, at]]);
  await touch("touchEnd", []);
  await expect(page.getByTestId("lens")).toBeVisible();
  expect((await read(page)).sliders).toEqual([chosen, chosen]);
  expect(await page.locator("main button").evaluateAll((all) => all.filter((b) => (b as HTMLElement).offsetParent).map((b) => b.getBoundingClientRect()).filter((r) => r.width < 43.5 || r.height < 43.5).length)).toBe(0);
  const violations = (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id);
  expect(violations).toEqual([]);
});
