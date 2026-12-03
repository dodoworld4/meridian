"use client";

/*
 * Showcase — the product proof layer (Halcyon edition).
 * BeforeAfter: paper vs forest-tinted comparison cards.
 * CommandCenter: the dark evergreen band with white mock panels + lime accents.
 * SalesMemory: timeline + structured memory (paper).
 * CtaBand: soft lime conversion band with a BorderBeam ring.
 */

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, CheckCircle2, Sparkles, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CountUp, Rise, SpotlightCard } from "./fx";
import { btnPrimary, focusRing, Section, SectionHeading } from "./sections";

/* ========================================================================== */
/*  BeforeAfter — "the old way" vs "with Meridian"                            */
/* ========================================================================== */

const BEFORE_ITEMS = [
  "5–8 disconnected tools",
  "Hours of manual research per list",
  "Generic cold templates",
  "Follow-ups that slip",
  "CRM cleanup on Fridays",
];

const AFTER_ITEMS = [
  "One connected workflow",
  "AI research on every lead",
  "Six frameworks, never the same email",
  "Intent-based follow-up queues",
  "CRM-ready exports in one click",
];

function CompareColumn({
  items,
  tone,
}: {
  items: string[];
  tone: "before" | "after";
}) {
  const isBefore = tone === "before";
  return (
    <SpotlightCard
      className={cn(
        "relative h-full p-7 md:p-8",
        isBefore
          ? "paper rounded-2xl"
          : "overflow-hidden rounded-2xl border border-goldline/50 bg-goldsoft/70",
      )}
    >
      {!isBefore ? (
        <span
          className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-gold/70 to-transparent"
          aria-hidden
        />
      ) : null}
      <p
        className={cn(
          "relative z-10 font-mono text-[10.5px] uppercase tracking-[0.22em]",
          isBefore ? "text-inkfaint" : "text-gold",
        )}
      >
        {isBefore ? "The old way" : "With Meridian"}
      </p>
      <ul className="relative z-10 mt-6 flex flex-col gap-4">
        {items.map((item, i) => (
          <motion.li
            key={item}
            initial={{ opacity: 0, x: isBefore ? -14 : 14 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.15 + i * 0.07, duration: 0.5 }}
            className={cn(
              "flex items-start gap-3 text-[14.5px] leading-relaxed",
              isBefore ? "text-inkmuted" : "text-ink",
            )}
          >
            {isBefore ? (
              <X className="mt-1 size-3.5 shrink-0 text-clay" aria-hidden />
            ) : (
              <Check className="mt-1 size-3.5 shrink-0 text-gold" aria-hidden />
            )}
            <span>{item}</span>
          </motion.li>
        ))}
      </ul>
    </SpotlightCard>
  );
}

export function BeforeAfter() {
  return (
    <Section id="before-after">
      <SectionHeading
        eyebrow="Before / after"
        index="05"
        title={
          <>
            What changes when the workflow becomes{" "}
            <span className="text-ghost">autonomous</span>
            <span className="dot-mint">?</span>
          </>
        }
        lead="Same quota, same territory — a completely different week."
      />
      <div className="relative mt-14 grid gap-5 md:grid-cols-2">
        <Rise delay={40} className="h-full">
          <CompareColumn items={BEFORE_ITEMS} tone="before" />
        </Rise>
        <Rise delay={140} className="h-full">
          <CompareColumn items={AFTER_ITEMS} tone="after" />
        </Rise>
        {/* compare badge — desktop only */}
        <motion.span
          initial={{ opacity: 0, scale: 0.5 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ delay: 0.35, type: "spring", stiffness: 260, damping: 16 }}
          className="absolute left-1/2 top-1/2 z-20 hidden size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-goldline bg-bgbg text-gold shadow-[0_16px_40px_-16px_rgba(30,53,36,0.6)] md:flex"
          aria-hidden
        >
          <ArrowRight className="size-4" />
        </motion.span>
      </div>
    </Section>
  );
}

/* ========================================================================== */
/*  CommandCenter — the dark evergreen band (visual peak)                     */
/* ========================================================================== */

const KPIS: Array<{
  label: string;
  to: number;
  decimals?: number;
  group?: boolean;
  prefix?: string;
  suffix?: string;
  accent?: boolean;
}> = [
  { label: "Pipeline", to: 1.24, decimals: 2, prefix: "$", suffix: "M", accent: true },
  { label: "Prospects", to: 4821, group: true },
  { label: "High-fit", to: 842 },
  { label: "Conversations", to: 216 },
  { label: "Meetings", to: 48 },
  { label: "Qualified opps", to: 17 },
];

const SEGMENTS = [
  { name: "US SaaS · 100–250 emp · new VP Sales", pct: 38 },
  { name: "B2B services · 50–200 emp · VP Sales", pct: 27 },
  { name: "Fintech · 200–500 emp · hiring SDRs", pct: 19 },
];

type RecoState = "idle" | "applied" | "dismissed";

function RecoCard() {
  const [state, setState] = useState<RecoState>("idle");
  const reduced = useReducedMotion();

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-panel p-5 shadow-[0_24px_54px_-28px_rgba(20,21,26,0.5)] md:p-6">
      <AnimatePresence mode="wait" initial={false}>
        {state === "idle" ? (
          <motion.div
            key="reco"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-6"
          >
            <div className="min-w-0">
              <p className="flex items-center gap-2 font-mono text-[9.5px] font-semibold uppercase tracking-[0.2em] text-gold">
                <Sparkles className="size-3" aria-hidden />
                AI recommendation
              </p>
              <p className="mt-2 text-[13.5px] leading-relaxed text-ink">
                &ldquo;Your highest-converting segment this week is US SaaS 100–250 employees with
                newly hired VPs of Sales. Increase campaign allocation by 20%.&rdquo;
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setState("applied")}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full bg-lime px-4 text-[12.5px] font-semibold text-limeink shadow-[0_10px_26px_-10px_rgba(150,189,47,0.6)] transition-all duration-200 hover:bg-[#d8f79a] active:translate-y-px",
                  focusRing,
                )}
              >
                Apply +20%
              </button>
              <button
                type="button"
                onClick={() => setState("dismissed")}
                className={cn(
                  "inline-flex h-9 items-center rounded-full border border-line2 px-4 text-[12.5px] font-medium text-inkmuted transition-all duration-200 hover:border-goldline/60 hover:text-ink active:translate-y-px",
                  focusRing,
                )}
              >
                Dismiss
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="done"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="flex items-start gap-3 md:items-center"
            role="status"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-lime/50 bg-limesoft text-gold2">
              <CheckCircle2 className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-ink">
                {state === "applied"
                  ? "Allocation updated — +20% to US SaaS · new VP Sales."
                  : "Recommendation dismissed — logged for the weekly review."}
              </p>
              <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-inkfaint">
                Sample interaction — no live campaign was changed
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SegmentBars() {
  const reduced = useReducedMotion();

  return (
    <div className="flex flex-col gap-3.5">
      <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-evermuted">
        Conversion share by segment — sample data
      </p>
      {SEGMENTS.map((s, i) => (
        <div key={s.name} className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
          <span className="w-full min-w-0 shrink-0 truncate text-[12.5px] text-evermuted sm:w-[240px] lg:w-[280px]">
            {s.name}
          </span>
          <span
            className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/[0.07]"
            aria-hidden
          >
            <motion.span
              className="block h-full rounded-full bg-gradient-to-r from-lime to-sky2"
              initial={reduced ? false : { width: 0 }}
              whileInView={{ width: `${s.pct}%` }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ delay: 0.2 + i * 0.14, duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
            />
          </span>
          <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-lime sm:w-10 sm:text-right">
            {s.pct}%
          </span>
        </div>
      ))}
    </div>
  );
}

const KINETIC_WORDS = ["Prospect", "Research", "Engage", "Book", "Follow up", "Analyze"];

export function CommandCenter() {
  return (
    <Section id="command-center">
      <Rise>
        <div className="relative overflow-hidden rounded-[2.5rem] border border-everline bg-everbg text-everink shadow-[0_90px_180px_-90px_rgba(11,30,21,0.85)]">
          {/* ambient glows */}
          <div
            className="pointer-events-none absolute -top-44 left-1/2 h-[440px] w-[760px] -translate-x-1/2 rounded-full opacity-80"
            style={{
              background:
                "radial-gradient(closest-side, rgba(64,116,76,0.22), rgba(150,189,47,0.07) 55%, transparent 78%)",
            }}
            aria-hidden
          />
          <div
            className="pointer-events-none absolute -bottom-48 right-[-160px] h-[420px] w-[560px] rounded-full opacity-60"
            style={{
              background: "radial-gradient(closest-side, rgba(64,116,76,0.18), transparent 75%)",
            }}
            aria-hidden
          />

          <div className="relative z-10 px-6 py-14 md:px-12 md:py-16 lg:px-16">
            {/* header */}
            <div className="flex flex-col items-center text-center">
              <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.24em] text-evermuted">
                <span className="rounded-full border border-everline bg-white/5 px-2 py-0.5 font-mono text-[9.5px] font-semibold tracking-[0.14em] text-lime">
                  06
                </span>
                Product preview
              </p>
              <h2 className="mt-5 max-w-[720px] text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.03em] text-everink md:text-[46px]">
                Revenue{" "}
                <span className="text-lime">Command Center</span>
              </h2>
              <p className="mt-4 max-w-[620px] text-[15.5px] leading-relaxed text-evermuted md:text-base">
                Pipeline, signals and conversations on one screen — with AI telling you where to
                push next.
              </p>
            </div>

            {/* KPI tiles with scanning beam */}
            <div
              className="relative mt-12 overflow-hidden rounded-2xl"
              role="img"
              aria-label="Sample pipeline metrics: pipeline $1.24 million, 4,821 prospects, 842 high-fit accounts, 216 active conversations, 48 meetings, 17 qualified opportunities"
            >
              <span className="scanline z-10" aria-hidden />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {KPIS.map((k) => (
                  <div key={k.label} className="rounded-xl border border-line bg-panel p-4 shadow-[0_18px_44px_-26px_rgba(20,21,26,0.55)]">
                    <p className="truncate font-mono text-[8.5px] uppercase tracking-[0.16em] text-inkfaint md:text-[9px]">
                      {k.label}
                    </p>
                    <p
                      className={cn(
                        "mt-2 text-[24px] font-semibold leading-none tracking-[-0.02em] md:text-[26px]",
                        k.accent ? "text-gold2" : "text-ink",
                      )}
                    >
                      <CountUp
                        to={k.to}
                        decimals={k.decimals}
                        group={k.group}
                        prefix={k.prefix}
                        suffix={k.suffix}
                      />
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* AI recommendation — interactive */}
            <div className="mt-4">
              <RecoCard />
            </div>

            {/* segment bars */}
            <div
              className="mt-4 rounded-2xl"
              role="img"
              aria-label="Conversion share by segment, demo data: US SaaS with 100 to 250 employees and new VP Sales 38%, B2B services 27%, Fintech 19%"
            >
              <SegmentBars />
            </div>

            {/* outlined kinetic strip */}
            <div className="kinetic-mask mt-14 select-none overflow-hidden" aria-hidden>
              <div className="kinetic-track flex w-max items-center gap-[0.8em] pr-[0.8em]">
                {[0, 1].map((dup) => (
                  <div key={dup} className="flex items-center gap-[0.8em]" aria-hidden={dup === 1}>
                    {KINETIC_WORDS.map((word) => (
                      <span key={word} className="flex items-center gap-[0.8em]">
                        <span className="text-outline-ever whitespace-nowrap font-sans text-[clamp(34px,4.6vw,60px)] font-semibold uppercase leading-none tracking-[0.06em]">
                          {word}
                        </span>
                        <span className="size-1.5 rotate-45 bg-lime/60" />
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Rise>
    </Section>
  );
}

/* ========================================================================== */
/*  SalesMemory — conversation timeline + structured memory panel             */
/* ========================================================================== */

const TIMELINE = [
  "Prospect identified",
  "Email sent",
  "Reply received",
  "Qualified",
  "Meeting held",
  "Pain point identified",
  "Objection recorded",
  "Follow-up sent",
  "Opportunity created",
  "Deal won",
];

const MEMORY_ROWS: Array<{ q: string; a: string }> = [
  { q: "What buyers care about", a: "Recurring pain points across conversations" },
  { q: "Which messages resonate", a: "Outreach themes that consistently earn replies" },
  { q: "Which objections appear", a: "And the answers that moved deals forward" },
  { q: "Where deals stall", a: "Stages and segments that lose momentum" },
];

export function SalesMemory() {
  return (
    <Section id="memory">
      <SectionHeading
        eyebrow="Sales memory"
        index="07"
        title={
          <>
            Every conversation makes the team{" "}
            <span className="text-ghost">smarter</span>
            <span className="dot-mint">.</span>
          </>
        }
        lead="Your CRM shouldn't just store contacts. It should understand what happened."
      />
      <div className="mt-14 grid gap-10 lg:grid-cols-2 lg:gap-8">
        {/* timeline */}
        <Rise className="h-full">
          <ol className="relative flex flex-col">
            <span
              className="absolute bottom-4 left-[13px] top-4 w-px bg-gradient-to-b from-goldline via-line to-line"
              aria-hidden
            />
            {TIMELINE.map((stage, i) => (
              <motion.li
                key={stage}
                initial={{ opacity: 0, x: -14 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.1 + i * 0.05, duration: 0.5 }}
                className="relative flex items-center gap-4 py-[7px] pl-11"
              >
                <span
                  className={cn(
                    "absolute left-0 size-[27px] rounded-full border text-center font-mono text-[9.5px] font-semibold leading-[25px]",
                    i === TIMELINE.length - 1
                      ? "border-gold bg-gold text-[var(--on-gold)] shadow-[0_10px_24px_-8px_rgba(30,53,36,0.8)]"
                      : "border-line2 bg-bgbg text-inkfaint",
                  )}
                  aria-hidden
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span
                  className={cn(
                    "text-[14px]",
                    i === TIMELINE.length - 1 ? "font-semibold text-ink" : "text-inkmuted",
                  )}
                >
                  {stage}
                </span>
                {i === TIMELINE.length - 1 ? (
                  <span className="ml-auto rounded-full border border-goldline/60 bg-goldsoft px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.16em] text-gold">
                    Outcome
                  </span>
                ) : null}
              </motion.li>
            ))}
          </ol>
        </Rise>

        {/* memory panel */}
        <Rise delay={120} className="h-full">
          <SpotlightCard className="paper relative h-full overflow-hidden rounded-2xl p-7 md:p-8">
            <span
              className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent"
              aria-hidden
            />
            <p className="relative z-10 font-mono text-[10.5px] uppercase tracking-[0.22em] text-gold">
              Structured sales memory
            </p>
            <dl className="relative z-10 mt-6 flex flex-col">
              {MEMORY_ROWS.map((row, i) => (
                <motion.div
                  key={row.q}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.25 + i * 0.08, duration: 0.5 }}
                  className={cn("py-4", i < MEMORY_ROWS.length - 1 && "border-b border-line")}
                >
                  <dt className="flex items-start gap-2.5 text-[14.5px] font-semibold text-ink">
                    <Check className="mt-1 size-3.5 shrink-0 text-gold" aria-hidden />
                    {row.q}
                  </dt>
                  <dd className="mt-1.5 pl-6 text-[13.5px] leading-relaxed text-inkmuted">
                    {row.a}
                  </dd>
                </motion.div>
              ))}
            </dl>
            <p className="relative z-10 mt-6 border-t border-line pt-5 text-[13.5px] leading-relaxed text-inkmuted">
              Over time, the system builds a memory of your sales process — so every rep starts
              with what the team already learned.
            </p>
          </SpotlightCard>
        </Rise>
      </div>
    </Section>
  );
}

/* ========================================================================== */
/*  CtaBand — evergreen tint conversion band                                  */
/* ========================================================================== */

export function CtaBand({ text }: { text: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[1180px] px-6 py-6">
      <Rise>
        <div className="relative overflow-hidden rounded-3xl border border-lime/40 bg-limesoft px-7 py-8 md:px-10 md:py-9">
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_120%_at_50%_50%,rgba(150,189,47,0.1),transparent_72%)]"
            aria-hidden
          />
          <div className="relative z-10 flex flex-col items-start justify-between gap-5 md:flex-row md:items-center md:gap-8">
            <div>
              <p className="mono-label">Early access</p>
              <p className="mt-2 max-w-[560px] text-balance text-[17px] font-medium leading-snug tracking-[-0.01em] text-ink md:text-[18.5px]">
                {text}
              </p>
            </div>
            <a
              href="#waitlist"
              className={cn(btnPrimary, "btn-sheen h-11 shrink-0 px-6 text-[14px]")}
            >
              Request early access
              <ArrowRight className="size-4" aria-hidden />
            </a>
          </div>
        </div>
      </Rise>
    </div>
  );
}
