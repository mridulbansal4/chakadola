import { defineConfig, devices } from "@playwright/test";

/** Accessibility audit of the running console (start it first: `docker compose up` or `pnpm start`). */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  workers: 1,
  reporter: [["list"]],
  use: { ...devices["Desktop Chrome"], baseURL: process.env.WEB_BASE_URL ?? "http://localhost:3000" },
});
