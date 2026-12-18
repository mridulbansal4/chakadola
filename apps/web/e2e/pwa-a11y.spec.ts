import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PWA = process.env.PWA_BASE_URL ?? "http://localhost:3001";

for (const [lang, night] of [["ଓଡ଼ିଆ", false], ["தமிழ்", false], ["हिन्दी", false], ["English", false], ["ଓଡ଼ିଆ", true], ["English", true]] as const) {
  test(`Rakshak PWA WCAG 2.2 AA (${lang}${night ? ", night command" : ""})`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(PWA);
    if (night) await page.getByRole("button", { name: /night command/i }).click();
    await page.getByRole("button", { name: lang, exact: true }).click();
    for (const tab of ["Crash SOS", "Coach", "Rah-Veer"]) {
      await page.getByRole("tab", { name: tab }).click();
      // let enter transitions finish: axe must sample resting colours, not a mid-fade blend
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"), null, { timeout: 5000 }).catch(() => undefined);
      await page.waitForTimeout(400);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      const serious = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.flatMap((v) => v.nodes.map((n) => `${tab}: ${v.id} @ ${n.target.join(" ")} :: ${(n.any[0]?.message ?? "").slice(0, 150)}`))).toEqual([]);
    }
  });
}
