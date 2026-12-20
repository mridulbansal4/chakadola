"use client";

import { Award, Building2 } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

interface CredentialChip {
  label: string;
}

interface TeamMilestoneCard {
  id: string;
  image: string;
  imageAlt: string;
  prizeLabel: string;
  title: string;
  summary: string;
  tags: readonly string[];
}

const TEAM_CREDENTIALS: readonly CredentialChip[] = [
  { label: "Enterprise-Level Production Systems" },
  { label: "Direct Government & Ministry Deployments" },
  { label: "VOIS Vodafone Idea National Winner (₹2L)" },
  { label: "Partner Engineering @ MindstriX" },
] as const;

const TEAM_MILESTONES: readonly TeamMilestoneCard[] = [
  {
    id: "pune-agri",
    image: "/team/pune-agri.jpg",
    imageAlt: "Team Chanakya felicitated on stage at Pune Agri Hackathon 2026 by the Hon. CM of Maharashtra",
    prizeLabel: "Winner (₹7,50,000)",
    title: "Pune Agri Hackathon 2026",
    summary:
      "Felicitated on stage by Hon. CM of Maharashtra Shri Devendra Fadnavis, Agriculture Minister & IAS leadership.",
    tags: ["CM of Maharashtra", "Worked with Government"],
  },
  {
    id: "iitb-health",
    image: "/team/iitb-health.jpg",
    imageAlt: "Team Chanakya receiving the 1st Runner-Up trophy at IIT Bombay Health-a-thon 2026",
    prizeLabel: "1st Runner-Up (₹2,50,000)",
    title: "IIT Bombay Health-a-thon 2026",
    summary:
      "4,700+ entries nationwide; built Diabetes Care AI with clinicians, OpenAI & Sarvam AI at KCDH IIT Bombay.",
    tags: ["IIT Bombay KCDH", "OpenAI & Sarvam AI"],
  },
  {
    id: "yc-bolna",
    image: "/team/yc-bolna.jpg",
    imageAlt: "Team Chanakya awarded Gold Builder at the Y Combinator x Bolna Buildathon in Bengaluru",
    prizeLabel: "Gold Builder (Top 5 / 2,000+)",
    title: "Y Combinator x Bolna Buildathon",
    summary:
      "Open-arena Symphony stage in Bengaluru competing directly against funded startups with sub-300 ms voice AI.",
    tags: ["Y Combinator Path", "Gold Builder"],
  },
  {
    id: "iqoo-finale",
    image: "/team/iqoo-finale.jpg",
    imageAlt: "Team Chanakya holding the 1st Runner-Up check at iQOO Hackathon 2026 Grand Finale",
    prizeLabel: "1st Runner-Up (₹2,00,000)",
    title: "iQOO Hackathon 2026 Grand Finale",
    summary:
      "Selected from 60,000+ nationwide registrations for on-device edge NPU AI built and shipped in 48 hours.",
    tags: ["iQOO Grand Finale", "60,000+ Entries"],
  },
] as const;

export function ProvenTeamSection() {
  const reducedMotion = useReducedMotion();

  return (
    <section
      id="team"
      aria-labelledby="team-heading"
      className="border-t border-hairline bg-canvas py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        {/* Editorial header */}
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: 16 }}
          whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-3xl"
        >
          <p className="font-mono text-[12px] tracking-[0.04em] text-ink-muted">
            Why us · Team Chanakya · MindstriX
          </p>
          <h2
            id="team-heading"
            className="font-display mt-3 text-[clamp(2.15rem,4.4vw,3.45rem)] leading-[1.06] tracking-[-0.025em] text-ink"
          >
            A proven team trusted by governments and global juries
          </h2>
        </motion.div>

        {/* Lead line + summary highlights */}
        <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <p className="max-w-[56ch] text-[15.5px] leading-[1.6] text-ink-secondary">
            Team Chanakya · MindstriX: enterprise-grade AI builders with{" "}
            <strong className="font-semibold text-ink">₹13 Lakh+</strong> in national hackathon podiums
            and direct state government deployments—now shipping CHAKADOLA for Odisha&rsquo;s 96 km
            NH-16 golden-hour corridor.
          </p>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13.5px] font-medium text-ink">
            <span className="inline-flex items-center gap-1.5">
              <Award className="h-4 w-4 shrink-0 text-marigold-ink" strokeWidth={1.75} aria-hidden="true" />
              5× National &amp; Int&rsquo;l Wins
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-4 w-4 shrink-0 text-ink-secondary" strokeWidth={1.75} aria-hidden="true" />
              Enterprise &amp; GovTech Ready
            </span>
          </div>
        </div>

        {/* Credential chips */}
        <div className="mt-6 flex flex-wrap gap-2">
          {TEAM_CREDENTIALS.map((cred) => (
            <span
              key={cred.label}
              className="rounded-full border border-hairline bg-surface-subtle px-3.5 py-1.5 text-[12.5px] font-medium text-ink-secondary"
            >
              {cred.label}
            </span>
          ))}
        </div>

        {/* Hairline divider + 4 podium proof cards */}
        <div className="mt-9 border-t border-hairline pt-9">
          <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-4">
            {TEAM_MILESTONES.map((item, idx) => (
              <motion.article
                key={item.id}
                initial={reducedMotion ? undefined : { opacity: 0, y: 18 }}
                whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.45,
                  delay: reducedMotion ? 0 : idx * 0.06,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="flex h-full flex-col"
              >
                <div className="overflow-hidden rounded-[16px] border border-hairline bg-surface-subtle aspect-[5/4]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image}
                    alt={item.imageAlt}
                    width={332}
                    height={266}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-center"
                  />
                </div>

                <div className="mt-4 flex flex-1 flex-col">
                  <div>
                    <span className="inline-flex items-center rounded-full border border-marigold/30 bg-marigold-wash px-3 py-1 text-[12px] font-medium text-marigold-ink tabular">
                      {item.prizeLabel}
                    </span>
                  </div>

                  <h3 className="font-display mt-3 text-[1.42rem] leading-[1.18] tracking-[-0.015em] text-ink">
                    {item.title}
                  </h3>

                  <p className="mt-2 flex-1 text-[13.5px] leading-[1.55] text-ink-secondary">
                    {item.summary}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-hairline bg-canvas px-2.5 py-1 text-[11.5px] font-medium text-ink-secondary"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
