import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const MODELS = ["spring-oscillator", "rotating-disk", "conical-pendulum", "banked-turn"];
const canvas = (page: Page) => page.locator(".sx-stage").first().evaluate((el) => getComputedStyle(el).backgroundColor + getComputedStyle(el).backgroundImage);

for (const model of MODELS) {
  test(`${model}: the canvas follows light, dark and greyscale, and each passes axe`, async ({ page }) => {
    await page.goto(`/${model}`);
    await page.waitForLoadState("networkidle");
    const seen: string[] = [];
    for (const name of ["亮色", "暗色", "黑白灰階"]) {
      await page.getByRole("button", { name: /^外觀/ }).click();
      await page.getByRole("button", { name, exact: true }).click();
      seen.push(await canvas(page));
      await page.waitForTimeout(400);
      const violations = (await new AxeBuilder({ page }).analyze()).violations;
      expect(violations.map((v) => `${name} ${v.id}: ${v.nodes.map((n) => `${n.target.join(" ")} ${n.any[0]?.message}`).slice(0, 2).join(", ")}`)).toEqual([]);
    }
    expect(seen[0]).not.toBe(seen[1]);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-mode", "mono");
  });
}
