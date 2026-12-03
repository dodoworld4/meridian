"use client";

/*
 * Shared design-system bits + core landing sections (Halcyon edition).
 * SpaceFS-style light editorial: cool gray ground, ink hairlines,
 * numbered feature rows, forest + lime accents, mono micro-labels.
 */

import { motion } from "framer-motion";
import {
  BadgeCheck,
  CalendarDays,
  Check,
  Compass,
  FileSearch,
  Globe,
  Plug,
  Radio,
  Upload,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CountUp, Rise, SpotlightCard } from "./fx";

/* ========================================================================== */
/*  Shared design-system bits — exported for sibling Meridian components      */
/* ========================================================================== */

export const focusRing =
  "outline-none focus-visible:ring-[3px] focus-visible:ring-mint/60 focus-visible:ring-offset-2 focus-visible:ring-offset-bgbg";

export const btnBase = cn(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold tracking-[-0.01em] transition-all duration-200 active:translate-y-px disabled:pointer-events-none disabled:opacity-60",
  focusRing,
);

export const btnPrimary = cn(
  btnBase,
  "h-11 bg-gold px-6 text-[var(--on-gold)] shadow-[0_12px_30px_-14px_rgba(30,53,36,0.55)] hover:bg-[#152818] hover:shadow-[0_16px_42px_-14px_rgba(30,53,36,0.65)]",
);

/* Bambuk-style lime block — the loud, confident accent CTA */
export const btnLime = cn(
  btnBase,
  "btn-lime h-11 px-6 shadow-[0_10px_28px_-12px_rgba(150,189,47,0.5)]",
);

export const btnOutline = cn(
  btnBase,
  "h-11 border border-line2 bg-transparent px-6 text-ink hover:border-goldline hover:bg-goldsoft hover:text-gold2",
);

export const btnGhost = cn(
  btnBase,
  "h-9 px-3.5 font-medium text-inkmuted hover:bg-ink/[0.05] hover:text-ink",
);

/* ========================================================================== */
/*  Reveal — generic scroll-in reveal (kept for sibling pages)                */
/* ========================================================================== */

export function Reveal({
  children,
  delay = 0,
  className,
  y = 26,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  y?: number;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, filter: "blur(8px)", scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)", scale: 1 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.85, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

/* ========================================================================== */
/*  Section / SectionHeading                                                  */
/* ========================================================================== */

export function Section({
  id,
  children,
  className,
}: {
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cn("relative py-24 md:py-32", id && "scroll-mt-24", className)}>
      <div className="mx-auto w-full max-w-[1180px] px-6">{children}</div>
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  index,
  title,
  lead,
  align = "center",
}: {
  eyebrow: string;
  /** editorial index rendered as a mono chip, e.g. "01" */
  index?: string;
  title: ReactNode;
  lead?: string;
  align?: "center" | "left";
}) {
  return (
    <Rise
      className={cn(
        "flex flex-col",
        align === "center" ? "items-center text-center" : "items-start text-left",
      )}
    >
      <p className="eyebrow mono-label flex items-center gap-3">
        {index ? (
          <span className="rounded-full border border-mint/40 bg-mintsoft px-2 py-0.5 font-mono text-[9.5px] font-semibold tracking-[0.14em] text-mintink">
            {index}
          </span>
        ) : null}
        {eyebrow}
      </p>
      <h2 className="mt-5 max-w-[820px] text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.03em] text-ink md:text-[46px]">
        {title}
      </h2>
      {lead ? (
        <p className="mt-4 max-w-[680px] text-pretty text-[15.5px] leading-relaxed text-inkmuted md:text-base">
          {lead}
        </p>
      ) : null}
    </Rise>
  );
}

/* ========================================================================== */
/*  TrustBar — mono uppercase brand marquee                                   */
/* ========================================================================== */

const TRUST_ITEMS = [
  "Northwind Analytics",
  "Heliostat Labs",
  "Brightpath",
  "Kestrel AI",
  "Lumen & Co",
  "Vanta Logistics",
  "Acme Industrial",
  "Parker & Finch",
];

export function TrustBar() {
  return (
    <div
      className="relative border-y border-line bg-bg2/60"
      role="region"
      aria-label="Teams running outbound on Meridian"
    >
      <div className="overflow-hidden py-6 [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
        <div className="marquee-track flex w-max items-center">
          {[0, 1].map((dup) => (
            <ul key={dup} className="flex items-center gap-12 pr-12" aria-hidden={dup === 1}>
              {TRUST_ITEMS.map((item) => (
                <li key={item} className="flex items-center gap-12">
                  <span className="whitespace-nowrap font-mono text-[11.5px] uppercase tracking-[0.3em] text-inkfaint">
                    {item}
                  </span>
                  <span className="size-1 rotate-45 bg-mint/60" aria-hidden />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ========================================================================== */
/*  Problem — "Generic outreach is dead" with an email contrast card          */
/* ========================================================================== */

const GENERIC_LINES = [
  "Dear Sir or Madam,",
  "I hope this email finds you well.",
  "I wanted to reach out because we help companies like yours unlock synergies.",
  "Quick call to pick your brain sometime this week?",
];

type MeridianLine = { pre: string; hl: string; post: string };

const MERIDIAN_LINES: MeridianLine[] = [
  { pre: "Hi Sarah — congrats on the ", hl: "$24M Series B", post: "." },
  { pre: "Onboarding ", hl: "four GTM hires in a quarter", post: " usually breaks research first." },
  { pre: "Every rep gets a ", hl: "researched call list", post: " by 8am — openers included." },
];

function EmailContrast() {
  return (
    <div className="relative mx-auto w-full max-w-[520px] pb-10 md:pb-14">
      {/* generic email — the old way */}
      <SpotlightCard
        className="paper relative -rotate-[0.6deg] rounded-2xl p-6 opacity-90 shadow-[0_24px_60px_-30px_rgba(20,21,26,0.25)] md:p-7"
      >
        <div className="relative z-10 flex items-center justify-between gap-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-inkfaint">
            The old way — generic
          </p>
          <span className="rounded-full border border-line2 px-2.5 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.18em] text-inkfaint">
            Template
          </span>
        </div>
        <div className="relative z-10 mt-5 flex flex-col gap-2.5">
          {GENERIC_LINES.map((line, i) => (
            <p
              key={line}
              className={cn(
                "text-[13.5px] leading-relaxed",
                i === 0 ? "text-inkmuted" : "text-inkfaint line-through decoration-clay/50",
              )}
            >
              {line}
            </p>
          ))}
        </div>
        <p className="relative z-10 mt-5 flex items-center gap-2 border-t border-line pt-4 font-mono text-[9px] uppercase tracking-[0.18em] text-inkfaint">
          <X className="size-3.5 text-clay" aria-hidden />
          Deleted in two seconds
        </p>
      </SpotlightCard>

      {/* meridian email — trigger-led */}
      <SpotlightCard className="relative z-10 -mt-8 ml-4 rotate-[0.75deg] overflow-hidden rounded-2xl border border-goldline/50 bg-goldsoft/80 p-6 shadow-[0_32px_70px_-30px_rgba(30,53,36,0.45)] md:ml-10 md:p-7">
        <span
          className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-gold/70 to-transparent"
          aria-hidden
        />
        <div className="relative z-10 flex items-center justify-between gap-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-gold">
            Meridian — trigger-led
          </p>
          <span className="rounded-full border border-goldline/60 bg-panel/80 px-2.5 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.18em] text-gold">
            Framework 1 / 6
          </span>
        </div>
        <div className="relative z-10 mt-5 flex flex-col gap-2.5">
          {MERIDIAN_LINES.map((line) => (
            <p key={line.hl} className="text-[13.5px] leading-relaxed text-ink">
              {line.pre}
              <span className="rounded-[3px] bg-panel/90 px-1 text-gold2">{line.hl}</span>
              {line.post}
            </p>
          ))}
        </div>
        <p className="relative z-10 mt-5 flex items-center gap-2 border-t border-goldline/40 pt-4 font-mono text-[9px] uppercase tracking-[0.18em] text-gold">
          <BadgeCheck className="size-3.5" aria-hidden />
          Booked · Tue 10:30
        </p>
      </SpotlightCard>
    </div>
  );
}

export function Problem() {
  return (
    <Section id="problem">
      <div className="grid items-center gap-14 lg:grid-cols-2 lg:gap-10">
        <div>
          <SectionHeading
            align="left"
            eyebrow="The problem"
            index="01"
            title={
              <>
                Generic outreach is <span className="text-ghost">dead</span>
                <span className="dot-mint">.</span>
              </>
            }
            lead="Buyers can smell a template in the first four words. Reps spend their mornings assembling context — and the first line of every email still sounds like everyone else's."
          />
          <Rise delay={140} className="mt-9 flex flex-col gap-4">
            <p className="max-w-[520px] text-[15px] leading-relaxed text-inkmuted">
              Meridian starts every email from an{" "}
              <span className="font-semibold text-ink">observable trigger</span> — a funding round,
              a hiring spree, a stack change — so the first line could only have been written for
              that one person.
            </p>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3 pt-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-inkfaint">
                <span className="text-gold">1–3%</span> — typical cold-email reply rate
              </p>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-inkfaint">
                <span className="text-gold">0 hrs</span> — research your team should spend per lead
              </p>
            </div>
            <span className="holo-line mt-3 max-w-[420px]" aria-hidden />
          </Rise>
        </div>
        <Rise delay={120} sweep>
          <EmailContrast />
        </Rise>
      </div>
    </Section>
  );
}

/* ========================================================================== */
/*  Stats — big CountUp numbers on an editorial hairline grid                 */
/* ========================================================================== */

const STATS: Array<{
  to: number;
  suffix: string;
  label: string;
  tag: string;
}> = [
  {
    to: 100,
    suffix: "%",
    label: "of sourced leads carry a verified, publicly visible email — with the source site attached",
    tag: "The public-email rule",
  },
  {
    to: 6,
    suffix: "",
    label: "rotating personalization frameworks — every lead gets a different, specific email",
    tag: "Intent engine",
  },
  {
    to: 40,
    suffix: "+",
    label: "intent signals tracked per campaign, tied to the seller's own product",
    tag: "Buying-signal feed",
  },
  {
    to: 3,
    suffix: "x",
    label: "reply lift when the first line mirrors a live trigger instead of a template",
    tag: "Pilot benchmark",
  },
];

export function Stats() {
  return (
    <Section id="numbers">
      <SectionHeading
        eyebrow="By the numbers"
        index="02"
        title={
          <>
            Outbound, but <span className="text-ghost">measurable</span>
            <span className="dot-mint">.</span>
          </>
        }
      />
      <div className="mt-16 border-b border-line">
        <div className="flex flex-col">
          {STATS.map((s, i) => (
            <div key={s.tag} className="border-t border-line">
              <Rise
                delay={i * 90}
                className="grid items-start gap-x-8 gap-y-4 py-12 md:py-16 lg:grid-cols-[72px_minmax(0,1fr)_360px] lg:gap-x-10"
              >
                <span className="row-num pt-3">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-[clamp(40px,4.6vw,64px)] font-semibold leading-none tracking-[-0.03em] text-ink">
                  <CountUp to={s.to} />
                  <span className="text-gold2">{s.suffix}</span>
                </p>
                <div className="lg:pt-1">
                  <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-inkfaint">
                    {s.tag}
                  </p>
                  <p className="mt-3 max-w-[360px] text-[15px] leading-relaxed text-inkmuted">
                    {s.label}
                  </p>
                </div>
              </Rise>
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

/* ========================================================================== */
/*  Workflow — one sentence to booked meetings, giant mono numerals           */
/* ========================================================================== */

const STEPS = [
  {
    n: "01",
    title: "Describe your ICP",
    copy: "One sentence in plain words. Meridian turns it into a precise, intent-driven research plan — observable buying signals, pain points, pitch angle.",
  },
  {
    n: "02",
    title: "Source with a spine",
    copy: "The AI searches the live web under one strict rule: a prospect is only accepted if their email is publicly visible. Every lead carries its verified address and the source site.",
    badge: "Public email required",
  },
  {
    n: "03",
    title: "Research every account",
    copy: "Deep research per lead: priority score, intent hook, call openers, likely objections — and the best moment to reach out.",
  },
  {
    n: "04",
    title: "Send intent, book meetings",
    copy: "Six rotating frameworks write a different, specific email for every lead. Replies land in the command center; meetings land on your booking page.",
  },
];

export function Workflow() {
  return (
    <Section id="workflow">
      <SectionHeading
        eyebrow="Workflow"
        index="03"
        title={
          <>
            From one sentence to <span className="text-ghost">booked meetings</span>
            <span className="dot-mint">.</span>
          </>
        }
        lead="Four steps. Your team touches the keyboard only when it's time to talk."
      />
      <div className="mt-16 border-b border-line">
        <ol className="flex flex-col">
          {STEPS.map((s, i) => (
            <li key={s.n} className="border-t border-line">
              <Rise
                delay={i * 90}
                className="grid items-start gap-x-8 gap-y-4 py-12 md:py-16 lg:grid-cols-[72px_minmax(0,1fr)_360px] lg:gap-x-10"
              >
                <span className="row-num pt-3">{s.n}</span>
                <div className="min-w-0">
                  <h3 className="text-[clamp(26px,3.6vw,42px)] font-semibold leading-[1.08] tracking-[-0.03em] text-ink">
                    {s.title}
                  </h3>
                  {s.badge ? (
                    <span className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-full border border-goldline/60 bg-goldsoft px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-gold">
                      <BadgeCheck className="size-3" aria-hidden />
                      {s.badge}
                    </span>
                  ) : null}
                </div>
                <p className="max-w-[360px] text-[15px] leading-relaxed text-inkmuted lg:pt-2">
                  {s.copy}
                </p>
              </Rise>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}

/* ========================================================================== */
/*  Features — bento grid with mini UI flourishes                             */
/* ========================================================================== */

const FRAMEWORKS = [
  "Trigger-led",
  "Pain-mirror",
  "Insight-led",
  "Peer-proof",
  "Question-led",
  "Observation",
];

const SIGNAL_ROWS = [
  { type: "Funding", text: "$24M Series B announced", dot: "bg-gold" },
  { type: "Hiring", text: "3 GTM roles posted this week", dot: "bg-lime" },
  { type: "Stack", text: "Apollo added to the growth stack", dot: "bg-clay" },
];

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

function BentoFrame({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <Rise delay={delay} className={cn("h-full", className)}>
      <SpotlightCard className="card-float lift group relative h-full overflow-hidden rounded-3xl p-6 md:p-7">
        <div className="relative z-10 flex h-full flex-col">{children}</div>
      </SpotlightCard>
    </Rise>
  );
}

function BentoIcon({ icon: Icon }: { icon: typeof Compass }) {
  return (
    <span className="inline-flex size-10 items-center justify-center rounded-xl border border-goldline/50 bg-goldsoft text-gold transition-transform duration-300 group-hover:scale-110">
      <Icon className="size-[18px]" aria-hidden />
    </span>
  );
}

export function Features() {
  return (
    <Section id="features">
      <SectionHeading
        eyebrow="Product"
        index="04"
        title={
          <>
            An outbound stack that <span className="text-ghost">runs itself</span>
            <span className="dot-mint">.</span>
          </>
        }
        lead="Sourcing with a spine, research with receipts, emails with intent — one layer across the whole outbound workflow."
      />
      <div className="mt-14 grid gap-4 lg:grid-cols-3">
        {/* public-email sourcing — wide */}
        <BentoFrame className="lg:col-span-2" delay={0}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-[400px]">
              <BentoIcon icon={Globe} />
              <h3 className="mt-4 text-[16.5px] font-semibold tracking-[-0.01em] text-ink">
                Public-email sourcing
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-inkmuted">
                Prospects are only accepted when their email is publicly visible on the web —
                directories, press pages, team pages. No guessed addresses, ever.
              </p>
            </div>
            <span className="rounded-full border border-goldline/60 bg-goldsoft px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-gold">
              The rule
            </span>
          </div>
          <div className="mt-6 rounded-xl border border-line bg-bgbg/60 p-3.5">
            <div className="flex items-center gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-goldline/50 bg-goldsoft font-mono text-[9.5px] font-semibold text-gold2">
                NR
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-semibold text-ink">
                  Noor Rahman · Ops Lead, Brightpath
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-[8.5px] uppercase tracking-[0.14em] text-inkfaint">
                  <BadgeCheck className="size-3 text-gold" aria-hidden />
                  n.rahman@brightpath.com · found on brightpath.com/team
                </p>
              </div>
            </div>
            <p className="mt-3 border-t border-line pt-2.5 font-mono text-[8.5px] uppercase tracking-[0.16em] text-inkfaint">
              1,284 public sources crawled this week · every lead carries its source site
            </p>
          </div>
        </BentoFrame>

        {/* framework wheel */}
        <BentoFrame delay={110}>
          <BentoIcon icon={FileSearch} />
          <h3 className="mt-4 text-[16.5px] font-semibold tracking-[-0.01em] text-ink">
            Framework-wheel emails
          </h3>
          <p className="mt-2 text-[13.5px] leading-relaxed text-inkmuted">
            Six rotating personalization frameworks keep every email different, specific and
            never generic.
          </p>
          <div className="mt-auto pt-5">
            <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
              <div className="ticker-track flex w-max items-center gap-2">
                {[0, 1].map((dup) => (
                  <div key={dup} className="flex items-center gap-2" aria-hidden={dup === 1}>
                    {FRAMEWORKS.map((f) => (
                      <span
                        key={f}
                        className="whitespace-nowrap rounded-full border border-goldline/50 bg-goldsoft/70 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-gold2"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </BentoFrame>

        {/* intent briefs */}
        <BentoFrame delay={0}>
          <BentoIcon icon={Compass} />
          <h3 className="mt-4 text-[16.5px] font-semibold tracking-[-0.01em] text-ink">
            Intent-based briefs
          </h3>
          <p className="mt-2 text-[13.5px] leading-relaxed text-inkmuted">
            Priority score, intent hook, call openers and objections — per lead.
          </p>
          <dl className="mt-auto flex flex-col pt-5 text-[12.5px]">
            <div className="flex items-center justify-between border-t border-line py-2">
              <dt className="text-inkfaint">Intent hook</dt>
              <dd className="font-medium text-ink">Budget window open</dd>
            </div>
            <div className="flex items-center justify-between border-t border-line py-2">
              <dt className="text-inkfaint">Call opener</dt>
              <dd className="font-medium text-ink">The four GTM hires</dd>
            </div>
            <div className="flex items-center justify-between border-t border-line py-2">
              <dt className="text-inkfaint">Best time</dt>
              <dd className="font-medium text-gold">Tue · 9:12</dd>
            </div>
          </dl>
        </BentoFrame>

        {/* signal feed */}
        <BentoFrame delay={110}>
          <BentoIcon icon={Radio} />
          <h3 className="mt-4 text-[16.5px] font-semibold tracking-[-0.01em] text-ink">
            Buying-signal feed
          </h3>
          <p className="mt-2 text-[13.5px] leading-relaxed text-inkmuted">
            Funding, hiring, expansion, stack, leadership and risk — tied to your product.
          </p>
          <ul className="mt-auto flex flex-col pt-5">
            {SIGNAL_ROWS.map((row) => (
              <li
                key={row.type}
                className="flex items-center gap-2.5 border-t border-line py-2 text-[12px]"
              >
                <span className={cn("pulse-dot size-1.5 rounded-full", row.dot)} aria-hidden />
                <span className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-inkfaint">
                  {row.type}
                </span>
                <span className="ml-auto truncate text-inkmuted">{row.text}</span>
              </li>
            ))}
          </ul>
        </BentoFrame>

        {/* command center */}
        <BentoFrame delay={220}>
          <BentoIcon icon={CalendarDays} />
          <h3 className="mt-4 text-[16.5px] font-semibold tracking-[-0.01em] text-ink">
            Command center
          </h3>
          <p className="mt-2 text-[13.5px] leading-relaxed text-inkmuted">
            Pipeline, signals and conversations on one screen — with AI telling you where to push.
          </p>
          <div className="mt-auto grid grid-cols-3 gap-2 pt-5">
            {[
              { label: "Pipeline", value: "$1.2M" },
              { label: "Meetings", value: "48" },
              { label: "Replies", value: "216" },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-lg border border-line bg-bgbg/60 px-2.5 py-2.5">
                <p className="font-mono text-[7.5px] uppercase tracking-[0.14em] text-inkfaint">
                  {kpi.label}
                </p>
                <p className="mt-1 text-[15px] font-semibold tabular-nums text-ink">{kpi.value}</p>
              </div>
            ))}
          </div>
        </BentoFrame>

        {/* booking pages — wide */}
        <BentoFrame className="lg:col-span-3" delay={0}>
          <div className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
            <div>
              <BentoIcon icon={CalendarDays} />
              <h3 className="mt-4 text-[16.5px] font-semibold tracking-[-0.01em] text-ink">
                Booking pages
              </h3>
              <p className="mt-2 max-w-[520px] text-[13.5px] leading-relaxed text-inkmuted">
                Every campaign gets a public booking page — the prospect picks a slot, the meeting
                lands on the right calendar with the full brief attached. CRM and integrations
                included.
              </p>
            </div>
            <div className="flex items-end gap-2" aria-hidden>
              {WEEK_DAYS.map((day, i) => (
                <div
                  key={day}
                  className={cn(
                    "flex w-14 flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5",
                    i === 1
                      ? "border-lime/60 bg-limesoft"
                      : "border-line bg-bgbg/60 opacity-70",
                  )}
                >
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-inkfaint">
                    {day}
                  </span>
                  <span
                    className={cn(
                      "font-mono text-[10px] font-semibold tabular-nums",
                      i === 1 ? "text-gold" : "text-inkfaint",
                    )}
                  >
                    {i === 1 ? "10:30" : "—"}
                  </span>
                  {i === 1 ? (
                    <span className="pulse-dot size-1 rounded-full bg-gold" aria-hidden />
                  ) : (
                    <span className="size-1 rounded-full bg-ink/10" aria-hidden />
                  )}
                </div>
              ))}
            </div>
          </div>
        </BentoFrame>
      </div>
    </Section>
  );
}

/* ========================================================================== */
/*  LeadSources                                                               */
/* ========================================================================== */

const SOURCES: Array<{
  icon: typeof Plug;
  badge: string | null;
  title: string;
  copy: string;
  points: string[];
}> = [
  {
    icon: Globe,
    badge: "Public email only",
    title: "AI web sourcing",
    copy: "Describe the ICP; the AI searches the live web for matching companies and decision-makers whose emails are publicly visible.",
    points: [
      "Verified public email on every lead",
      "The source site is attached to each row",
      "Fresh from the web — not stale databases",
    ],
  },
  {
    icon: Plug,
    badge: "BYOK",
    title: "Your data providers",
    copy: "Connect Apollo or Lusha with your own API key and run prospecting on your existing subscription credits.",
    points: [
      "Your keys, your credits — zero markup",
      "Keys stored encrypted, never shared",
      "Provider per campaign, switch anytime",
    ],
  },
  {
    icon: Upload,
    badge: null,
    title: "Upload CSV / Excel",
    copy: "Drop in the list you already own. Meridian auto-maps the name and company columns, dedupes and enriches every row.",
    points: ["Automatic column mapping", "Dedupe on import", "Enrichment pass on every row"],
  },
];

export function LeadSources() {
  return (
    <Section id="sources">
      <SectionHeading
        eyebrow="Lead sources"
        index="08"
        title={
          <>
            Three ways to feed the <span className="text-ghost">engine</span>
            <span className="dot-mint">.</span>
          </>
        }
        lead="Use one source or all three at once — every lead lands in the same research pipeline."
      />
      <div className="mt-14 grid gap-4 md:grid-cols-3">
        {SOURCES.map((s, i) => (
          <Rise key={s.title} delay={i * 110} className="h-full">
            <SpotlightCard className="card-float lift flex h-full flex-col rounded-3xl p-6 md:p-7">
              <div className="relative z-10 flex items-center justify-between gap-3">
                <BentoIcon icon={s.icon} />
                {s.badge ? (
                  <span className="rounded-full border border-goldline/60 bg-goldsoft px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-gold">
                    {s.badge}
                  </span>
                ) : null}
              </div>
              <h3 className="relative z-10 mt-5 text-[16px] font-semibold tracking-[-0.01em] text-ink">
                {s.title}
              </h3>
              <p className="relative z-10 mt-2 text-[13.5px] leading-relaxed text-inkmuted">
                {s.copy}
              </p>
              <ul className="relative z-10 mt-5 flex flex-1 flex-col gap-2.5 border-t border-line pt-5">
                {s.points.map((p) => (
                  <li key={p} className="flex items-start gap-2.5 text-[13px] text-inkmuted">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-gold" aria-hidden />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </SpotlightCard>
          </Rise>
        ))}
      </div>
    </Section>
  );
}
