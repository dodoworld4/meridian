"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleDot,
  FileSearch,
  Flame,
  Link2,
  Loader2,
  Search,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Reveal } from "./ui";

/*
 * ResearchBox — the "try Meridian on your ICP" widget.
 * Describe your ideal customer, the agent plays a short research run,
 * and you get three sample prospects with fit scores, buying signals
 * and source-linked briefs. Free, no signup wall before the payoff.
 */

type Prospect = {
  name: string;
  role: string;
  company: string;
  score: number;
  signal: string;
  brief: string;
  sources: string[];
};

const SAMPLES: { keys: string[]; label: string; icp: string; prospects: Prospect[] }[] = [
  {
    keys: ["fintech", "bank", "payment", "lending"],
    label: "Fintech ops teams",
    icp: "Series A–C fintech companies in North America hiring revenue-ops or growth leaders",
    prospects: [
      {
        name: "Sarah Whitfield",
        role: "VP Revenue Operations",
        company: "Ledgerline",
        score: 94,
        signal: "Hiring 3 SDRs this quarter",
        brief: "Ledgerline doubled payment volume after its Series B and just opened a Denver GTM hub. Sarah posted the revenue-ops charter two weeks ago — she owns tooling decisions now, before headcount lands.",
        sources: ["ledgerline.com/careers", "linkedin.com/in/sarahwhitfield", "techcrunch.com"],
      },
      {
        name: "Daniel Okafor",
        role: "Head of Growth",
        company: "Northbeam Pay",
        score: 89,
        signal: "New to role — 6 weeks",
        brief: "Daniel moved from Stripe in October and publicly stated a 90-day plan to rebuild outbound. New leaders in seat under one quarter buy research tools earliest.",
        sources: ["linkedin.com/in/danokafor", "northbeampay.com/blog"],
      },
      {
        name: "Elena Kovacs",
        role: "Director of Sales Strategy",
        company: "Harborline",
        score: 85,
        signal: "Expanding into two new regions",
        brief: "Harborline announced LATAM and DACH expansion on its Q3 call. Elena owns the territory plan; region expansion means net-new lists, not CRM cleanups.",
        sources: ["harborline.com/investors", "linkedin.com/in/elenakovacs"],
      },
    ],
  },
  {
    keys: ["saas", "b2b", "software", "startup"],
    label: "B2B SaaS founders",
    icp: "Seed–Series B B2B SaaS founders who started a sales team this year",
    prospects: [
      {
        name: "Marcus Reed",
        role: "Co-founder & CEO",
        company: "Brightmill",
        score: 92,
        signal: "First SDR hired last month",
        brief: "Brightmill's first SDR started in November, and Marcus is still running outbound himself. Founders in that window buy prospect research before they buy CRMs.",
        sources: ["brightmill.io/team", "linkedin.com/in/marcusreed", "ycombinator.com"],
      },
      {
        name: "Priya Natarajan",
        role: "VP Sales",
        company: "Cobalt Systems",
        score: 88,
        signal: "Just raised Series A",
        brief: "Cobalt closed its $12M Series A three weeks ago with an explicit GTM-hiring mandate. Priya's CTA post lists 'pipeline coverage' as the quarter's gap.",
        sources: ["cobaltystems.com/press", "linkedin.com/in/priyanat", "crunchbase.com"],
      },
      {
        name: "Tomás Herrera",
        role: "Head of Demand Gen",
        company: "Skiffworks",
        score: 84,
        signal: "Publishing outbound content",
        brief: "Tomás started a weekly outbound teardown newsletter — a public commitment to outbound as a channel. Content authors are the easiest champions to arm.",
        sources: ["skiffworks.com/blog", "linkedin.com/in/tomasherrera"],
      },
    ],
  },
  {
    keys: ["health", "clinic", "medical", "hospital"],
    label: "Healthcare buyers",
    icp: "Mid-market healthcare operators adding patient-acquisition leaders",
    prospects: [
      {
        name: "Amanda Cole",
        role: "Director of Patient Growth",
        company: "Carepoint Health",
        score: 91,
        signal: "Opening two clinics in Q1",
        brief: "Carepoint's board minutes show two new clinic sites approved for Q1. Amanda's team owns enrollment targets; new sites mean new outreach territory.",
        sources: ["carepointhealth.org/news", "linkedin.com/in/amandacole"],
      },
      {
        name: "Dr. Isaac Mensah",
        role: "Chief Operating Officer",
        company: "Riverbend Clinics",
        score: 87,
        signal: "New to role — 8 weeks",
        brief: "Isaac moved from a 40-site network to Riverbend and inherited a referral pipeline with no research process. New COOs re-evaluate tooling in their first quarter.",
        sources: ["riverbendclinics.com/about", "linkedin.com/in/isaacmensah"],
      },
      {
        name: "Grace Lindqvist",
        role: "VP Marketing",
        company: "Auralis Care",
        score: 83,
        signal: "Hiring growth team",
        brief: "Auralis posted four growth roles in six weeks. Grace's job posts name 'outbound to referral partners' — the exact motion research briefs support.",
        sources: ["auralis.care/careers", "linkedin.com/in/gracelindqvist"],
      },
    ],
  },
  {
    keys: ["agency", "consultanc", "services"],
    label: "Agency new-business leads",
    icp: "Growth leads at digital agencies who need a steadier new-business pipeline",
    prospects: [
      {
        name: "James Whitaker",
        role: "New Business Director",
        company: "Fold & Co",
        score: 90,
        signal: "Lost two anchor clients",
        brief: "Fold & Co's case-study page removed two enterprise logos this quarter — the classic anchor-client gap. New-business directors feel pipeline gaps within weeks.",
        sources: ["foldandco.com/work", "linkedin.com/in/jameswhitaker"],
      },
      {
        name: "Nadia Osman",
        role: "Head of Growth",
        company: "Fieldnote Studio",
        score: 86,
        signal: "Launching a new service line",
        brief: "Fieldnote announced an AI-implementation practice last month. New service lines need new buyers — research is how agencies find them fast.",
        sources: ["fieldnote.studio/blog", "linkedin.com/in/nadiaosman"],
      },
      {
        name: "Chris Delaney",
        role: "Managing Partner",
        company: "Northside Digital",
        score: 82,
        signal: "Hiring an SDR",
        brief: "Northside's first-ever SDR posting went up two weeks ago. Chris is building outbound from scratch and will compare tooling now, not later.",
        sources: ["norsidedigital.com/careers", "linkedin.com/in/chrisdelaney"],
      },
    ],
  },
];

const DEFAULT_PROSPECTS = SAMPLES[1].prospects;

/*
 * The ready-to-go prompt that lives in the box: written from the SDR's
 * seat ("I am an SDR…") so a first-time visitor sees a real question
 * instead of an empty field. Mentions "fintech" so the sample run picks
 * the matching prospect set.
 */
const SDR_PROMPT =
  "I am an SDR at a B2B software company. Research this ICP for me: Series A–C fintech companies in North America hiring revenue-ops or growth leaders. Find my 3 best-fit prospects and brief me on each.";

const STEPS = [
  { label: "Parsing your ICP", detail: "Roles, industries, stage, geography" },
  { label: "Searching public sources", detail: "Company pages, profiles, filings, news" },
  { label: "Verifying roles & contacts", detail: "Current title, employer, public contact route" },
  { label: "Scoring fit & buying signals", detail: "Ranked by how well they match" },
];

function pickSample(text: string) {
  const lower = text.toLowerCase();
  for (const s of SAMPLES) {
    if (s.keys.some((k) => lower.includes(k))) return s;
  }
  return null;
}

export function ResearchBox() {
  const [icp, setIcp] = useState(SDR_PROMPT);
  const [phase, setPhase] = useState<"idle" | "running" | "done">("idle");
  const [stepIndex, setStepIndex] = useState(0);
  const [results, setResults] = useState<Prospect[]>([]);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timers.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const run = useCallback(() => {
    if (phase === "running") return;
    const chosen = pickSample(icp);
    const match = chosen ?? (icp.trim() ? { prospects: DEFAULT_PROSPECTS, icp: icp.trim() } : SAMPLES[1]);
    setResults(match.prospects);
    setPhase("running");
    setStepIndex(0);
    timers.current.forEach((t) => window.clearTimeout(t));
    const delays = [500, 1100, 1700, 2300];
    delays.forEach((d, i) => {
      timers.current.push(
        window.setTimeout(() => {
          setStepIndex(i + 1);
          if (i === delays.length - 1) setPhase("done");
        }, d)
      );
    });
  }, [icp, phase]);

  const reset = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    setPhase("idle");
    setStepIndex(0);
  };

  return (
    <Reveal delay={0.18} className="mx-auto mt-10 w-full max-w-3xl px-4">
      <div className="vos-shadow-lift relative overflow-hidden rounded-[28px] border border-[#e6ebf2] bg-white text-left">
        {/* header strip */}
        <div className="flex items-center justify-between border-b border-[#eef1f5] bg-[#f8fafd] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-7 place-items-center rounded-lg bg-[#eaf3ff] text-[#126FF6]">
              <Sparkles size={15} />
            </span>
            <div>
              <p className="text-[14px] font-semibold text-[#0a0a0a]">Ask your AI</p>
              <p className="text-[11.5px] text-[#6b7280]">
                Describe your ICP — get 3 prospects with briefs, free
              </p>
            </div>
          </div>
          <span className="hidden items-center gap-1.5 rounded-full border border-[#e5e7eb] bg-white px-3 py-1 font-mono text-[10.5px] font-medium text-[#374151] sm:inline-flex">
            FREE · NO SIGNUP
          </span>
        </div>

        <div className="p-5 sm:p-6">
          <AnimatePresence mode="wait" initial={false}>
            {phase === "idle" && (
              <motion.div
                key="idle"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
              >
                <textarea
                  value={icp}
                  onChange={(e) => setIcp(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) run();
                  }}
                  rows={3}
                  placeholder="Describe your ideal customer — e.g. “Series A–C fintech companies in North America hiring revenue-ops leaders”"
                  className="w-full resize-none rounded-2xl border border-[#e2e6ec] bg-[#fbfcfe] px-4 py-3.5 text-[15px] leading-relaxed text-[#0a0a0a] outline-none transition-all placeholder:text-[#9aa0a6] focus:border-[#126FF6] focus:bg-white focus:ring-4 focus:ring-[#126FF6]/10"
                />

                {/* example chips */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#8a94a3]">
                    Try:
                  </span>
                  {SAMPLES.map((s) => (
                    <button
                      key={s.label}
                      onClick={() => setIcp(s.icp)}
                      className="cursor-pointer rounded-full border border-[#e2e6ec] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#374151] transition-all hover:border-[#126FF6]/40 hover:bg-[#f2f7ff] hover:text-[#126FF6]"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[12px] text-[#8a94a3]">
                    Sample run of the agent — your real workspace scores every lead this way.
                  </p>
                  <button
                    onClick={run}
                    data-magnetic
                    className="vos-btn-blue inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-6 text-[14.5px] font-semibold text-white"
                  >
                    <Search size={15} />
                    Find 3 prospects free
                    <ArrowRight size={15} className="opacity-90" />
                  </button>
                </div>
              </motion.div>
            )}

            {phase === "running" && (
              <motion.div
                key="running"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="py-2"
              >
                <div className="space-y-2.5">
                  {STEPS.map((s, i) => {
                    const done = i < stepIndex;
                    const active = i === stepIndex;
                    return (
                      <div
                        key={s.label}
                        className={`flex items-center gap-3 rounded-2xl border px-4 py-3 transition-all duration-300 ${
                          done
                            ? "border-[#d8f3e3] bg-[#f2fcf6]"
                            : active
                              ? "border-[#126FF6]/25 bg-[#f2f7ff]"
                              : "border-[#eef1f5] bg-white opacity-55"
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 size={17} className="shrink-0 text-[#12b76a]" />
                        ) : active ? (
                          <Loader2 size={17} className="shrink-0 animate-spin text-[#126FF6]" />
                        ) : (
                          <CircleDot size={17} className="shrink-0 text-[#c3c9d1]" />
                        )}
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-semibold text-[#0a0a0a]">{s.label}</p>
                          <p className="truncate text-[11.5px] text-[#6b7280]">{s.detail}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {phase === "done" && results.length > 0 && (
              <motion.div
                key="done"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.3 }}
              >
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-medium text-[#12b76a]">
                    ✓ 3 prospects ranked by fit and buying signals
                  </p>
                  <button
                    onClick={reset}
                    className="cursor-pointer font-mono text-[11px] uppercase tracking-[0.12em] text-[#6b7280] transition-colors hover:text-[#0a0a0a]"
                  >
                    Run again
                  </button>
                </div>

                <div className="mt-3 space-y-3">
                  {results.map((p, i) => (
                    <motion.div
                      key={p.name}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08 + i * 0.1, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                      className="rounded-2xl border border-[#eef1f5] bg-[#fbfcfe] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eaf3ff] font-mono text-[13px] font-bold text-[#126FF6]">
                            {p.name
                              .split(" ")
                              .map((n) => n[0])
                              .join("")}
                          </span>
                          <div>
                            <p className="text-[14.5px] font-semibold text-[#0a0a0a]">
                              {p.name}
                              {i === 0 && (
                                <span className="ml-2 inline-flex translate-y-[-1px] items-center gap-1 rounded-full bg-[#fff1e8] px-2 py-0.5 text-[10.5px] font-semibold text-[#e2620b]">
                                  <Flame size={10} /> call first
                                </span>
                              )}
                            </p>
                            <p className="flex items-center gap-1.5 text-[12px] text-[#6b7280]">
                              {p.role} · <Building2 size={11} /> {p.company}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#fff4ec] px-2.5 py-1 text-[11.5px] font-medium text-[#c2410c]">
                            <TrendingUp size={11} /> {p.signal}
                          </span>
                          <span className="rounded-full bg-[#126FF6] px-2.5 py-1 text-[11.5px] font-bold text-white">
                            {p.score} fit
                          </span>
                        </div>
                      </div>

                      <p className="mt-3 border-l-2 border-[#126FF6]/25 pl-3 text-[13px] leading-relaxed text-[#374151]">
                        {p.brief}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <FileSearch size={12} className="text-[#8a94a3]" />
                        {p.sources.map((src) => (
                          <span
                            key={src}
                            className="inline-flex items-center gap-1 rounded-full border border-[#e5e7eb] bg-white px-2 py-0.5 font-mono text-[10px] text-[#6b7280]"
                          >
                            <Link2 size={9} />
                            {src}
                          </span>
                        ))}
                      </div>
                    </motion.div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#f2f7ff] px-4 py-3">
                  <p className="text-[12.5px] text-[#374151]">
                    This is 3 of 20 free briefs in the trial — every claim links to its source.
                  </p>
                  <a
                    href="#/signup"
                    data-magnetic
                    className="vos-btn-blue inline-flex h-10 items-center gap-2 rounded-full px-5 text-[13.5px] font-semibold text-white"
                  >
                    Run it on your full list
                    <ArrowRight size={14} className="opacity-90" />
                  </a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Reveal>
  );
}
