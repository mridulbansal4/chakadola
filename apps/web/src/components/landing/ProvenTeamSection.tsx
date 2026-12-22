"use client";

import { ArrowUpRight, Award, Building2 } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { SUBMISSION_LINKS } from "@/lib/config";

interface TeamMilestoneCard {
  id: string;
  image: string;
  imageAlt: string;
  width: number;
  height: number;
  objectPosition: string;
  award: string;
  event: string;
  highlight: string;
  keywords: readonly [string, string];
}

interface FounderProfile {
  name: string;
  role: string;
  ownership: string;
  linkedinHref: string;
  linkedinHandle: string;
}

const TEAM_KEYWORDS: readonly string[] = [
  "Pune Institute of Computer Technology (PICT)",
  "Direct State Government & ICU Validations",
  "Vodafone India VOIS Marathon 2.0 National Winner (CSR Backed)",
  "TechFiesta '26 International 1st Place",
] as const;

const TEAM_FOUNDERS: readonly FounderProfile[] = [
  {
    name: "Mridul Bansal",
    role: "Principal Systems & Cloud",
    ownership:
      "Rust micro-crates (ingestor, router, crypto), PostGIS E-01..E-14 WORM schema, Ed25519 / RFC 6962 Merkle ledger, 114 µs in-process Rust PDF 1.4 BSA Sec 63 generator, GCP asia-south1 Terraform & CI.",
    linkedinHref: SUBMISSION_LINKS.linkedinMridul,
    linkedinHandle: "in/mridulbansal4",
  },
  {
    name: "Srujan Satav",
    role: "Edge Vision, IMU AI, UI/PWA & Hardware",
    ownership:
      "YOLO11n ONNX, M-02b DashcamCrashNet 5-fold OOF, 22.6 KB INT8 1D-TCN (0/797 real neg FPR), Rule 02 evals, ₹690 Kavach-Tag C++17 firmware/netlist, Next.js 15.5 Console & 5.69 MB offline PWA.",
    linkedinHref: SUBMISSION_LINKS.linkedinSrujan,
    linkedinHandle: "in/satavsrujan",
  },
  {
    name: "Harshad Dhavane",
    role: "Agentic AI, Indic Voice & Indian DPI",
    ownership:
      "Google ADK + LangGraph deterministic ATLS & PM-RAHAT FSMs, 4-language (Odia/Tamil/Hindi/English) 64-WAV voice stack, and Indian statutory DPI (S.O. 2489(E), BSA Sec 63, DPDP Act 2023).",
    linkedinHref: SUBMISSION_LINKS.linkedinHarshad,
    linkedinHandle: "in/harshad-dhavane-b60154310",
  },
] as const;

const TEAM_MILESTONES: readonly TeamMilestoneCard[] = [
  {
    id: "pune-agri",
    image: "/team/pune-agri.png",
    imageAlt:
      "Team Chanakya receiving ₹15,00,000 Runner-up cheque and trophy on stage at Pune Agri Hackathon 2026 from Hon. Chief Minister of Maharashtra Shri Devendra Fadnavis",
    width: 800,
    height: 800,
    objectPosition: "50% 18%",
    award: "Runner-up (₹15,00,000)",
    event: "Pune Agri Hackathon 2026 (Govt. of Maharashtra)",
    highlight:
      "Selected from 2,000+ teams and felicitated on stage by Hon. CM Shri Devendra Fadnavis for state-scale public-sector delivery.",
    keywords: ["CM Felicitated", "2,000+ Teams"],
  },
  {
    id: "iitb-health",
    image: "/team/iitb-health.jpg",
    imageAlt:
      "Team Chanakya holding ₹2,50,000 First Runner-Up cheque at IIT Bombay Health-a-thon KCDH 2026",
    width: 1024,
    height: 682,
    objectPosition: "50% 28%",
    award: "1st Runner-Up (₹2,50,000)",
    event: "IIT Bombay Health-a-thon (KCDH 2026)",
    highlight:
      "4,700+ registrations nationwide; hospital ICU bedside validation powering CHAKADOLA's zero-hallucination ATLS & ER workflows.",
    keywords: ["IIT Bombay KCDH", "4,700+ Entries"],
  },
  {
    id: "yc-bolna",
    image: "/team/yc-bolna.jpg",
    imageAlt:
      "Team Chanakya receiving Gold Builder Award and trophy on stage at Y Combinator x Bolna Symphony Buildathon 2026",
    width: 480,
    height: 320,
    objectPosition: "50% 25%",
    award: "Gold Builder Award (₹60,000)",
    event: "Y Combinator x Bolna Symphony 2026",
    highlight:
      "Recognized by Y Combinator in production Indic Voice AI - directly powering CHAKADOLA's 4-language ATLS voice coach.",
    keywords: ["Y Combinator", "Indic Voice AI"],
  },
  {
    id: "iqoo-finale",
    image: "/team/iqoo-finale.jpg",
    imageAlt:
      "Team Chanakya holding ₹2,50,000 combined National 1st Runner-Up & Pune 2nd awards at vivo x iQOO Hackathon 2026",
    width: 800,
    height: 533,
    objectPosition: "50% 28%",
    award: "Nat'l 1st Runner-Up + City 2nd (₹2,50,000)",
    event: "vivo x iQOO Hackathon 2026",
    highlight:
      "Selected from 60,000+ entries for phone-specific edge optimization on ₹8,000 Androids, 22.6 KB INT8 TCN & 5.69 MB offline PWA.",
    keywords: ["60,000+ Entries", "On-Device Edge AI"],
  },
] as const;

export function ProvenTeamSection() {
  const reducedMotion = useReducedMotion();

  return (
    <section
      id="team"
      aria-labelledby="team-heading"
      className="scroll-mt-16 border-t border-hairline bg-canvas py-24 lg:py-28"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
          whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="flex max-w-2xl flex-col gap-3">
            <h2
              id="team-heading"
              className="font-display m-0 text-[clamp(2.25rem,4.3vw,3.4rem)] leading-[1.06] font-normal tracking-[-0.025em] text-ink"
            >
              A proven team trusted by governments and global juries
            </h2>
            <p className="m-0 text-[15.5px] leading-[1.6] text-ink-muted">
              Team Chanakya · MindstriX (PICT Pune): 3-founder full-stack systems &amp; clinical AI builders with{" "}
              <strong className="font-medium text-ink">₹20.6 Lakh+</strong> across six national &amp; international
              hackathon podiums.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-[13.5px] text-ink">
            <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
              <Award className="h-4 w-4 shrink-0 text-p2" strokeWidth={1.75} aria-hidden="true" />
              <span>6x National &amp; Int&rsquo;l Wins</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
              <Building2 className="h-4 w-4 shrink-0 text-ink-2" strokeWidth={1.75} aria-hidden="true" />
              <span>GovTech, ICU &amp; Edge Proven</span>
            </span>
          </div>
        </motion.div>

        {/* Quiet keyword strip with single bottom hairline */}
        <div className="mt-7 mb-10 flex flex-wrap items-center gap-2.5 border-b border-hairline pb-6">
          {TEAM_KEYWORDS.map((keyword) => (
            <span
              key={keyword}
              className="rounded-pill border border-hairline bg-surface-subtle px-3.5 py-1.5 text-[12px] font-medium text-ink-2"
            >
              {keyword}
            </span>
          ))}
        </div>

        {/* 4 high-resolution podium cards */}
        <div className="grid grid-cols-1 items-stretch gap-7 sm:grid-cols-2 lg:grid-cols-4">
          {TEAM_MILESTONES.map((item, idx) => (
            <motion.figure
              key={item.id}
              initial={reducedMotion ? undefined : { opacity: 0, y: 16 }}
              whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{
                duration: 0.45,
                delay: reducedMotion ? 0 : idx * 0.06,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="m-0 flex h-full flex-col gap-3.5"
            >
              <div className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[14px] border border-hairline bg-surface-subtle">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.image}
                  alt={item.imageAlt}
                  width={item.width}
                  height={item.height}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                  style={{ objectPosition: item.objectPosition }}
                />
              </div>

              <figcaption className="flex flex-1 flex-col gap-2">
                <div className="flex flex-col items-start gap-2">
                  <span className="inline-flex items-center rounded-pill border border-p2/30 bg-tint-p2 px-3 py-1 text-[11.5px] font-medium text-p2 tabular">
                    {item.award}
                  </span>
                  <h3 className="font-display m-0 text-[19px] leading-[1.24] font-normal tracking-[-0.015em] text-ink">
                    {item.event}
                  </h3>
                </div>

                <p className="m-0 text-[13.5px] leading-[1.55] text-ink-2">
                  {item.highlight}
                </p>

                <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
                  {item.keywords.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-pill border border-hairline bg-canvas px-2.5 py-1 text-[11.5px] font-medium text-ink-muted"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </figcaption>
            </motion.figure>
          ))}
        </div>

        {/* 3-Founder Ownership & LinkedIn Strip (Card 02 §8 & Card 04 §7 Parity) */}
        <div className="mt-12 grid grid-cols-1 gap-5 border-t border-hairline pt-10 md:grid-cols-3">
          {TEAM_FOUNDERS.map((founder) => (
            <div
              key={founder.name}
              className="flex flex-col justify-between gap-4 rounded-card border border-hairline bg-surface p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="m-0 text-[16.5px] leading-6 font-medium text-ink">
                      {founder.name}
                    </h3>
                    <p className="m-0 mt-0.5 text-[12.5px] font-medium text-ink-muted">
                      {founder.role}
                    </p>
                  </div>
                </div>
                <p className="m-0 mt-3 text-[13px] leading-[1.55] text-ink-2">
                  {founder.ownership}
                </p>
              </div>

              <div>
                <a
                  href={founder.linkedinHref}
                  target="_blank"
                  rel="noreferrer"
                  className="press inline-flex min-h-[44px] items-center gap-1.5 rounded-pill border border-hairline bg-chip px-3.5 text-[12.5px] font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle hover:text-ink-black sm:min-h-[36px]"
                >
                  <span>LinkedIn · {founder.linkedinHandle}</span>
                  <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
