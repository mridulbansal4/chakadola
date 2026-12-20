import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const here = path.dirname(fileURLToPath(import.meta.url));

// Standalone output (used by the Dockerfile) needs symlink rights, which Windows dev shells usually lack.
// Linux/macOS/Docker: standalone by default. Override with NEXT_STANDALONE=1|0.
const standalone =
  process.env.NEXT_STANDALONE === "1" || (process.env.NEXT_STANDALONE !== "0" && process.platform !== "win32");

const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
];

const config: NextConfig = {
  output: standalone ? "standalone" : undefined,
  // Monorepo: trace files from the repo root so the standalone bundle includes workspace packages.
  outputFileTracingRoot: path.join(here, "../.."),
  transpilePackages: ["@chakadola/shared-schemas"],
  // Allows importing the labelled seed bootstrap from data/seed (outside apps/web).
  experimental: { externalDir: true },
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: SECURITY_HEADERS,
      },
    ];
  },
};

export default config;
