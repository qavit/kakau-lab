import { expect, test } from "@playwright/test";

// Root-font enlargement is the original defect's condition, not browser zoom.
for (const [width, height, font] of [
  [360, 800, 100], [360, 800, 200], [390, 844, 100], [390, 844, 200],
  [1280, 800, 100], [1440, 900, 100],
]) {
  for (const mode of ["light", "dark"]) {
    test(`Interference reflow ${width}x${height} root ${font}% ${mode} @a11y`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript((m) => {
        localStorage.setItem("mode", m);
        localStorage.setItem("kakau-lab-interference-sidebar", "open");
        localStorage.setItem("kakau-lab-interference-plot-hint", "dismissed");
      }, mode);
      await page.goto("/interference");
      await expect(page.locator("[data-interference-runtime]")).toHaveAttribute("data-interference-frame", /.+/);
      await page.addStyleTag({ content: `html{font-size:${font}% !important}` });
      await expect(page.locator(".if-summary mjx-container svg").first()).toBeVisible();
      for (const activity of ["measure", "count", "antiphase", "time", "edge"]) {
        await page.locator(`[data-activity-tab="${activity}"]`).click();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        expect(await page.locator(".interference-lab").evaluate(lab => {
          const bad: string[] = [];
          for (const el of lab.querySelectorAll("button,summary,select,input:not([type=hidden]),[data-interference-plot]")) {
            const r = el.getBoundingClientRect();
            if (!r.width || !r.height || getComputedStyle(el).visibility === "hidden") continue;
            const target = el.matches("input[type=radio],input[type=checkbox]") ? el.closest("label") ?? el : el;
            const box = target.getBoundingClientRect();
            if (box.width < 43.5 || box.height < 43.5) bad.push(`${target.tagName} ${box.width}x${box.height}`);
          }
          return bad;
        })).toEqual([]);
      }
      if (font === 100) {
        const appearance = page.locator(".theme-menu__trigger");
        await appearance.click();
        const menu = page.locator(".theme-menu__list");
        await expect(menu).toBeVisible();
        const menuBox = (await menu.boundingBox())!;
        expect(menuBox.x).toBeGreaterThanOrEqual(0);
        expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(width);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        await page.keyboard.press("Escape");
        await expect(appearance).toBeFocused();
      }
      // Long display equations remain intact and reachable in their own scroll container.
      const formulas = await page.locator(".if-summary__formulas .formula").evaluateAll(els => els.map(el => {
        const svg = el.querySelector("svg")!;
        return { client: el.clientWidth, scroll: el.scrollWidth, svg: svg.getBoundingClientRect().width, overflow: getComputedStyle(el).overflowX };
      }));
      for (const f of formulas) {
        expect(f.overflow).toBe("auto");
        expect(f.scroll).toBeGreaterThanOrEqual(Math.floor(f.svg));
      }
      if (font === 200) {
        const formula = page.locator(".if-summary__formulas .formula").filter({ has: page.locator("svg") });
        const scrollable = await formula.evaluateAll(els => els.findIndex(el => el.scrollWidth > el.clientWidth + 1));
        expect(scrollable).toBeGreaterThanOrEqual(0);
        const equation = formula.nth(scrollable);
        await equation.focus();
        expect(await equation.evaluate(el => el === document.activeElement)).toBe(true);
        await page.keyboard.press("ArrowRight");
        await expect.poll(() => equation.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
      }
      await page.locator("details.if-advanced summary").click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await page.locator("details.if-advanced summary").click();
      const plot = page.locator("[data-interference-plot]");
      await plot.focus();
      await page.keyboard.press("Enter");
      await page.keyboard.press("ArrowRight");
      const point = await page.locator("[data-point-position]").textContent();
      await page.locator('[data-action="projection"]').click();
      await expect(page.locator('[data-action="projection"]')).toHaveAttribute("aria-pressed", "true");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await page.locator('[data-action="projection"]').click();
      await expect(page.locator("[data-point-position]")).toHaveText(point!);
    });
  }
}

// Separate the pre-existing shared-menu limitation from the repaired page-reflow assertions.
// Do not mark the whole reflow test as expected-failing: that would mask a returned 435px defect.
for (const width of [360, 390]) {
  for (const mode of ["light", "dark"]) {
    test(`known ThemeMenu clipping ${width}px root 200% ${mode} @a11y`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.addInitScript(m => localStorage.setItem("mode", m), mode);
      await page.goto("/interference");
      await expect(page.locator("[data-interference-runtime]")).toHaveAttribute("data-interference-frame", /.+/);
      await page.addStyleTag({ content: "html{font-size:200% !important}" });
      await page.locator(".theme-menu__trigger").click();
      const list = page.locator(".theme-menu__list");
      await expect(list).toBeVisible();
      const box = (await list.boundingBox())!;
      test.fail(true, "Reproduced on c17159b: the shared menu flips past the right edge at 200%; outside this summary-only CSS repair.");
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    });
  }
}
