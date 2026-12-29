import { expect, test, type Page } from "@playwright/test";

const CJK = /[\u3000-\u9fff\uff00-\uffef]/;
const open = async (page: Page) => {
  await page.goto("/en/circular-motion");
  await page.locator("main[data-interactive]").waitFor();
};
/** Everything a reader or a screen reader is given: visible text plus accessible names. */
const strings = (page: Page) => page.locator("main").evaluate((main) => {
  const attrs = [...main.querySelectorAll("[aria-label], [aria-valuetext], [title]")].flatMap((el) => ["aria-label", "aria-valuetext", "title"].map((a) => el.getAttribute(a) ?? ""));
  return [(main as HTMLElement).innerText, ...attrs].join("\n");
});
const expectEnglish = async (page: Page, where: string) => {
  const found = (await strings(page)).split("\n").filter((line) => CJK.test(line) && !["中", "中文版"].includes(line.trim())); // the language switch names itself in Chinese
  expect(found, where).toEqual([]);
};

test("the English explorer has no Chinese in any view, with explanations on", async ({ page }) => {
  await open(page);
  await expect(page.locator("main")).toHaveAttribute("lang", "en");
  await page.getByRole("button", { name: "Explain", exact: true }).click();
  for (const concept of ["Angle and radian", "Angular velocity", "Period and frequency", "Speed and velocity", "Acceleration"]) {
    await page.getByRole("button", { name: concept, exact: true }).click();
    await expectEnglish(page, concept);
    for (const panel of ["Compare sizes", "Graphs and analysis"]) {
      const entry = page.getByRole("button", { name: panel });
      if (!(await entry.count())) continue;
      await entry.click();
      await expectEnglish(page, `${concept}: ${panel}`);
      await page.getByRole("button", { name: "Back", exact: true }).click();
    }
  }
  await page.getByRole("button", { name: "Explore", exact: true }).click();
  for (const lens of ["Angle and arc", "Period and frequency", "ω and speed", "Centripetal acceleration", "Change in velocity"]) {
    await page.getByRole("button", { name: lens, exact: true }).click();
    await expectEnglish(page, lens);
  }
  await page.getByRole("button", { name: "Add a second particle" }).click();
  await expectEnglish(page, "two particles");
});

test("the English article is not set as the acceleration symbol, and symbols still are", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Explain", exact: true }).click();
  await page.getByRole("button", { name: "Acceleration", exact: true }).click();
  const after = await page.locator("main var.ex-sym").evaluateAll((all) => all.map((v) => [v.textContent, v.nextSibling?.textContent ?? ""]));
  expect(after.filter(([symbol, next]) => symbol === "a" && /^ [a-z]/.test(next!))).toEqual([]);
  expect(after.some(([symbol]) => symbol === "a")).toBe(true);
});

test("English analysis link and language switch stay on the matching page", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("advanced")).toHaveAttribute("href", /^\/en\/circular-motion\?view=advanced&s=/);
  await page.getByTestId("advanced").click();
  await page.getByRole("link", { name: "Back to explore" }).click();
  await expect(page).toHaveURL(/\/en\/circular-motion$/);
  await page.getByRole("link", { name: "中文版" }).click();
  await expect(page).toHaveURL(/\/circular-motion$/);
});

for (const [width, height] of [[1440, 900], [390, 844], [360, 740]] as const) {
  test(`English fits ${width}px at 100% and 200% text`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    for (const size of ["100%", "200%"]) {
      await page.evaluate((v) => { document.documentElement.style.fontSize = v; }, size);
      for (const concept of ["Angle and radian", "Speed and velocity", "Acceleration"]) {
        await page.getByRole("button", { name: concept, exact: true }).click();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${size} ${concept}`).toBeLessThanOrEqual(0);
      }
    }
  });
}

test("zh: clockwise motion in the free angle lens draws the arc it travelled", async ({ page }) => {
  await page.goto("/circular-motion");
  await page.locator("main[data-interactive]").waitFor();
  await page.getByRole("button", { name: "自由探索" }).click();
  await page.getByRole("button", { name: "暫停" }).click();
  await page.getByRole("button", { name: "重設起點" }).click();
  await page.getByLabel("角速度 ω（正為逆時針）", { exact: true }).fill("-1");
  for (let i = 0; i < 10; i++) await page.getByRole("button", { name: "逐步 0.1 s" }).click();
  // R = 2 m turned 1 rad clockwise: 2 m of arc, not the 10.57 m of the counter-clockwise position angle.
  await expect(page.getByTestId("eq")).toContainText("2.00 m");
  await expect(page.getByTestId("eq")).toContainText("1.00 rad");
  await expect(page.getByTestId("theta")).toContainText("5.28 rad");
});
