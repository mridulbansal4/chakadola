import { Instrument_Serif, JetBrains_Mono, Noto_Sans_Devanagari, Noto_Sans_Oriya, Noto_Sans_Tamil, Plus_Jakarta_Sans } from "next/font/google";

// Self-hosted at build time by next/font. globals.css layers these variables in front of the
// DESIGN.md family stacks, so if a font is unavailable the CSS stack still applies.
export const display = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--nf-display", display: "swap" });
export const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--nf-sans", display: "swap" });
export const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--nf-mono", display: "swap" });
export const odia = Noto_Sans_Oriya({ subsets: ["oriya"], variable: "--nf-odia", display: "swap", preload: false });
export const tamil = Noto_Sans_Tamil({ subsets: ["tamil"], variable: "--nf-tamil", display: "swap", preload: false });
export const deva = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--nf-deva", display: "swap", preload: false });

export const fontVariables = [display, sans, mono, odia, tamil, deva].map((f) => f.variable).join(" ");
