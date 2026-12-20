"use client";

import { Award, Building2 } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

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

const TEAM_KEYWORDS: readonly string[] = [
  "Enterprise-Level Production Systems",
  "Direct Government & Ministry Deployments",
  "VOIS Vodafone Idea National Winner (₹2L)",
  "Partner Engineering @ MindstriX",
] as const;

const TEAM_MILESTONES: readonly TeamMilestoneCard[] = [
  {
    id: "pune-agri",
    image: "/team/pune-agri.png",
    imageAlt:
      "Srujan Satav receiving ₹7,50,000 cheque and trophy on stage at Pune Agri Hackathon 2026 from Hon. Chief Minister of Maharashtra Shri Devendra Fadnavis",
    width: 800,
    height: 800,
    objectPosition: "50% 18%",
    award: "Winner (₹7,50,000)",
    event: "Pune Agri Hackathon 2026",
    highlight:
      "Felicitated on stage by Hon. CM of Maharashtra Shri Devendra Fadnavis, Agriculture Minister & IAS leadership.",
    keywords: ["CM of Maharashtra", "Worked with Government"],
  },
  {
    id: "iitb-health",
    image: "/team/iitb-health.jpg",
    imageAlt:
      "Team holding ₹2,50,000 First Runner-Up cheque at IIT Bombay Health-a-thon 2026 with OpenAI, Sarvam AI, Koita Foundation and KCDH",
    width: 1024,
    height: 682,
    objectPosition: "50% 28%",
    award: "1st Runner-Up (₹2,50,000)",
    event: "IIT Bombay Health-a-thon 2026",
    highlight:
      "4,700+ entries nationwide; built Diabetes Care AI with clinicians, OpenAI & Sarvam AI at KCDH IIT Bombay.",
    keywords: ["IIT Bombay KCDH", "OpenAI & Sarvam AI"],
  },
  {
    id: "yc-bolna",
    image: "/team/yc-bolna.jpg",
    imageAlt:
      "Team Chanakya receiving Gold Builder Award and trophy on stage at Y Combinator x Bolna Symphony Buildathon",
    width: 480,
    height: 320,
    objectPosition: "50% 25%",
    award: "Gold Builder (Top 5 / 2,000+)",
    event: "Y Combinator x Bolna Buildathon",
    highlight:
      "Open-arena Symphony stage in Bengaluru competing directly against funded startups with sub-300 ms voice AI.",
    keywords: ["Y Combinator Path", "Gold Builder"],
  },
  {
    id: "iqoo-finale",
    image: "/team/iqoo-finale.jpg",
    imageAlt:
      "Team Chanakya holding ₹2,00,000 First Runner-Up cheque at iQOO Hackathon 2026 Grand Finale in Bengaluru",
    width: 800,
    height: 533,
    objectPosition: "50% 28%",
    award: "1st Runner-Up (₹2,00,000)",
    event: "iQOO Hackathon 2026 Grand Finale",
    highlight:
      "Selected from 60,000+ nationwide registrations for on-device edge NPU AI built and shipped in 48 hours.",
    keywords: ["iQOO Grand Finale", "60,000+ Entries"],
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
        {/* Clean 2-column header — matches reference layout & airy breathing room */}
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
              Team Chanakya · MindstriX: enterprise-grade AI builders with{" "}
              <strong className="font-medium text-ink">₹13 Lakh+</strong> in national hackathon
              podiums and direct state government deployments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-[13.5px] text-ink">
            <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
              <Award className="h-4 w-4 shrink-0 text-marigold-ink" strokeWidth={1.75} aria-hidden="true" />
              <span>5x National &amp; Int&rsquo;l Wins</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
              <Building2 className="h-4 w-4 shrink-0 text-ink-secondary" strokeWidth={1.75} aria-hidden="true" />
              <span>Enterprise &amp; GovTech Ready</span>
            </span>
          </div>
        </motion.div>

        {/* Quiet keyword strip with single bottom hairline */}
        <div className="mt-7 mb-10 flex flex-wrap items-center gap-2.5 border-b border-hairline pb-6">
          {TEAM_KEYWORDS.map((keyword) => (
            <span
              key={keyword}
              className="rounded-full border border-hairline bg-surface-subtle px-3.5 py-1.5 text-[12px] font-medium text-ink-secondary"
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
                  <span className="inline-flex items-center rounded-full border border-marigold/30 bg-marigold-wash px-3 py-1 text-[11.5px] font-medium text-marigold-ink tabular">
                    {item.award}
                  </span>
                  <h3 className="font-display m-0 text-[19px] leading-[1.24] font-normal tracking-[-0.015em] text-ink">
                    {item.event}
                  </h3>
                </div>

                <p className="m-0 text-[13.5px] leading-[1.55] text-ink-secondary">
                  {item.highlight}
                </p>

                <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
                  {item.keywords.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-hairline bg-canvas px-2.5 py-1 text-[11.5px] font-medium text-ink-muted"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  );
}
