import {
  Instrument_Serif,
  JetBrains_Mono,
  Noto_Sans_Devanagari,
  Noto_Sans_Oriya,
  Noto_Sans_Tamil,
  Plus_Jakarta_Sans,
} from "next/font/google";

// Self-hosted at build time by next/font so offline Docker builds always have crisp fallback glyphs,
// while Google Sans Flex (loaded via <link> in layout.tsx) leads the --font-sans stack when online.
export const display = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--nf-display",
  display: "swap",
});
export const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--nf-sans",
  display: "swap",
});
export const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--nf-mono",
  display: "swap",
});
export const odia = Noto_Sans_Oriya({
  subsets: ["oriya"],
  variable: "--nf-odia",
  display: "swap",
  preload: false,
});
export const tamil = Noto_Sans_Tamil({
  subsets: ["tamil"],
  variable: "--nf-tamil",
  display: "swap",
  preload: false,
});
export const deva = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  variable: "--nf-deva",
  display: "swap",
  preload: false,
});

export const fontVariables = [display, sans, mono, odia, tamil, deva].map((f) => f.variable).join(" ");
