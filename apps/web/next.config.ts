import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const here = path.dirname(fileURLToPath(import.meta.url));

const config: NextConfig = {
  output: "standalone",
  // Monorepo: trace files from the repo root so the standalone bundle includes workspace packages.
  outputFileTracingRoot: path.join(here, "../.."),
  transpilePackages: ["@chakadola/shared-schemas"],
  // Allows importing the labelled seed bootstrap from data/seed (outside apps/web).
  experimental: { externalDir: true },
  reactStrictMode: true,
  poweredByHeader: false,
};

export default config;
