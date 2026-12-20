import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const ROUTES = ["/", "/console", "/vision", "/bystander", "/simulator", "/er", "/sho", "/audit", "/benchmarks"];

for (const theme of ["day-civic", "night-command"] as const) {
  for (const route of ROUTES) {
    test(`WCAG 2.2 AA: ${route} (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("chakadola.theme", t), theme);
      await page.goto(route);
      await page.waitForLoadState("networkidle").catch(() => undefined);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .exclude(".maplibregl-canvas") // WebGL canvas: map content is mirrored in an accessible table
        .analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      const detail = serious.flatMap((v) =>
        v.nodes.map((n) => `${v.id} @ ${n.target.join(" ")} :: ${(n.any[0]?.message ?? n.failureSummary ?? "").slice(0, 160)}`),
      );
      expect(detail).toEqual([]);
    });
  }
}
