import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": path.join(here, "src"),
      "@seed": path.join(here, "../../data/seed"),
    },
  },
  test: { include: ["src/**/*.test.ts"], environment: "node" },
});
