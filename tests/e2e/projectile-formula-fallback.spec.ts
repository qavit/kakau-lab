// The chart legend, mini charts and tooltip are dark overlays. Before MathJax typesets — or if it
// never loads — their formulas are the plain-LaTeX <code> fallback, which must stay legible there.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const MATHJAX = "**/mathjax/tex-svg.js";
const legendFormula = (page: Page) => page.locator(".legend span", { hasText: /^速度/ }).locator(".formula-inline");

const ready = async (page: Page) => {
  // A held MathJax request can hold back the load event; the page is usable well before that.
  await page.goto("/projectile", { waitUntil: "domcontentloaded" });
  await expect(page.locator("main")).toHaveAttribute("data-interactive", "true");
};

/** WCAG contrast of an element's text against the legend's own dark backdrop, composited over the
 * stage, using the formula's own background when it paints one. */
const legendContrast = (page: Page) => page.evaluate(() => {
  const parse = (c: string) => { const m = c.match(/[\d.]+/g)!.map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
  const over = (top: ReturnType<typeof parse>, under: ReturnType<typeof parse>) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const lum = ({ r, g, b }: { r: number; g: number; b: number }) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const legend = document.querySelector(".legend")!;
  const el = [...legend.querySelectorAll("span")].find(s => s.textContent?.startsWith("速度"))!.querySelector(".formula-inline")!;
  // The legend is translucent over the dark chart. Compositing it over white instead is the worst
  // case for light text, so a pass here is a pass over any stage.
  let bg = over(parse(getComputedStyle(legend).backgroundColor), { r: 255, g: 255, b: 255, a: 1 });
  const own = parse(getComputedStyle(el).backgroundColor);
  if (own.a > 0) bg = over(own, bg);
  const fg = parse(getComputedStyle(el).color);
  const [hi, lo] = [lum(fg), lum(bg)].sort((x, y) => y - x);
  return { ratio: (hi + 0.05) / (lo + 0.05), plain: el.classList.contains("formula-plain"), typeset: !!el.querySelector("mjx-container svg") };
});

const contrastViolations = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
  return r.violations.flatMap(v => v.nodes.map(n => `${v.id}: ${n.html.slice(0, 120)}`));
};

test("@a11y legend formula: MathJax renders normally, contrast passes", async ({ page }) => {
  await ready(page);
  await expect(legendFormula(page).locator("mjx-container svg")).toBeVisible();
  const c = await legendContrast(page);
  expect(c.typeset).toBe(true);
  expect(c.ratio).toBeGreaterThanOrEqual(4.5);
  expect(await contrastViolations(page)).toEqual([]);
});

test("@a11y legend formula: delayed MathJax shows a legible fallback, then typesets", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>(r => { release = r; });
  await page.route(MATHJAX, async route => { await gate; await route.continue(); });
  await ready(page);
  await expect(legendFormula(page)).toHaveText("\\vec v");
  const before = await legendContrast(page);
  expect(before.plain).toBe(true);
  expect(before.ratio).toBeGreaterThanOrEqual(4.5);
  expect(await contrastViolations(page)).toEqual([]);
  release();
  await expect(legendFormula(page).locator("mjx-container svg")).toBeVisible({ timeout: 15_000 });
  const after = await legendContrast(page);
  expect(after.typeset).toBe(true);
  expect(after.ratio).toBeGreaterThanOrEqual(4.5);
  expect(await contrastViolations(page)).toEqual([]);
});

test("@a11y legend formula: MathJax load failure keeps the fallback visible and legible", async ({ page }) => {
  await page.route(MATHJAX, route => route.abort());
  await ready(page);
  await page.waitForTimeout(1500);
  await expect(legendFormula(page)).toBeVisible();
  await expect(legendFormula(page)).toHaveText("\\vec v");
  const c = await legendContrast(page);
  expect(c.plain).toBe(true);
  expect(c.typeset).toBe(false);
  expect(c.ratio).toBeGreaterThanOrEqual(4.5);
  expect(await contrastViolations(page)).toEqual([]);
});
