import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { THEME_BOOT_SCRIPT } from "@/components/shell/ThemeToggle";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "CHAKADOLA (ଚକାଡୋଳା) · Golden-Hour Trauma OS", template: "%s · CHAKADOLA" },
  description:
    "Unblinking highway crash AI, CoERS TPL + e-RaktKosh survival routing, and <5-min PM-RAHAT cashless pre-authorization OS for Odisha & Bharat.",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    title: "CHAKADOLA (ଚକାଡୋଳା) · Unblinking Golden-Hour Trauma OS",
    description: "Autonomous Crash AI · CoERS TPL Trauma Routing · Golden-Hour PM-RAHAT Cashless Care",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
  },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@8..144,100..1000&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
