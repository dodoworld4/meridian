"use client";

import { Flame, Home, Sparkles, TrendingUp } from "lucide-react";
import { Reveal, Eyebrow } from "./ui";

/*
 * IcpRanking — the home-page ranking feature.
 * Headline copy is the product promise, verbatim:
 * "Set your ICP once and Meridian ranks your best-fit companies and
 *  contacts on your Home page — scored by fit and buying signals."
 */

const ranked = [
  {
    company: "Ledgerline",
    contact: "Sarah Whitfield · VP RevOps",
    score: 94,
    signal: "Hiring 3 SDRs",
    hot: true,
  },
  {
    company: "Cobalt Systems",
    contact: "Priya Natarajan · VP Sales",
    score: 88,
    signal: "Raised Series A",
    hot: true,
  },
  {
    company: "Harborline",
    contact: "Elena Kovacs · Sales Dir.",
    score: 85,
    signal: "Two new regions",
    hot: false,
  },
  {
    company: "Brightmill",
    contact: "Marcus Reed · CEO",
    score: 79,
    signal: "First SDR hired",
    hot: false,
  },
  {
    company: "Skiffworks",
    contact: "Tomás Herrera · Demand Gen",
    score: 72,
    signal: "Outbound newsletter",
    hot: false,
  },
];

export function IcpRanking() {
  return (
    <section id="ranking" className="px-4 py-14 sm:px-6">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2 lg:gap-14">
        {/* copy */}
        <Reveal>
          <Eyebrow>Your home page</Eyebrow>
          <h2 className="mt-4 text-[clamp(30px,4.4vw,52px)] font-semibold leading-[1.08] tracking-[-0.02em] text-[#0a0a0a]">
            Set your ICP once and Meridian ranks your best-fit companies and
            contacts on your Home page —{" "}
            <span className="text-[#126FF6]">scored by fit and buying signals.</span>
          </h2>
          <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-[#4b5563]">
            Write your ideal customer profile in plain language once. Every
            morning the workspace opens on the same ranked list: who matches,
            who is in market right now, and which signal put them there.
          </p>

          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#eef1f5] bg-white p-5 vos-shadow-soft">
              <p className="flex items-center gap-2 text-[14px] font-semibold text-[#0a0a0a]">
                <span className="grid size-7 place-items-center rounded-lg bg-[#eaf3ff] text-[#126FF6]">
                  <Sparkles size={14} />
                </span>
                Fit score
              </p>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[#6b7280]">
                0–100, computed from role seniority, industry, company stage and
                the criteria in your ICP. The list is ordered by it.
              </p>
            </div>
            <div className="rounded-2xl border border-[#eef1f5] bg-white p-5 vos-shadow-soft">
              <p className="flex items-center gap-2 text-[14px] font-semibold text-[#0a0a0a]">
                <span className="grid size-7 place-items-center rounded-lg bg-[#fff1e8] text-[#e2620b]">
                  <TrendingUp size={14} />
                </span>
                Buying signals
              </p>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[#6b7280]">
                Observed, sourced events — hiring sprees, funding, expansion,
                new leaders — that say the timing is now, not someday.
              </p>
            </div>
          </div>

          <ul className="mt-6 space-y-2.5 text-[14.5px] text-[#374151]">
            {[
              "Ranks both companies and the named contacts inside them",
              "Re-scores as new signals appear — the list refreshes itself",
              "One click from a ranked row to its source-linked research brief",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2.5">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#126FF6]" />
                {t}
              </li>
            ))}
          </ul>
        </Reveal>

        {/* ranked-list mock */}
        <Reveal delay={0.12}>
          <div className="vos-shadow-lift overflow-hidden rounded-[26px] border border-[#e6ebf2] bg-white">
            {/* window chrome */}
            <div className="flex items-center justify-between border-b border-[#eef1f5] bg-[#f8fafd] px-5 py-3">
              <span className="flex items-center gap-2 text-[13px] font-semibold text-[#0a0a0a]">
                <Home size={14} className="text-[#126FF6]" />
                Home — ranked for you
              </span>
              <span className="rounded-full border border-[#e5e7eb] bg-white px-2.5 py-0.5 font-mono text-[10.5px] text-[#6b7280]">
                ICP: fintech rev-ops
              </span>
            </div>

            <div className="p-4">
              {ranked.map((r, i) => (
                <div
                  key={r.company}
                  className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 ${
                    i === 0
                      ? "border-[#126FF6]/25 bg-[#f2f7ff]"
                      : "border-transparent hover:border-[#eef1f5] hover:bg-[#fbfcfe]"
                  } transition-colors`}
                >
                  <span className="w-5 shrink-0 text-center font-mono text-[11px] text-[#9aa0a6]">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate text-[13.5px] font-semibold text-[#0a0a0a]">
                      {r.company}
                      {r.hot && (
                        <span className="inline-flex translate-y-[-1px] items-center gap-1 rounded-full bg-[#fff1e8] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#e2620b]">
                          <Flame size={9} /> signal
                        </span>
                      )}
                    </p>
                    <p className="truncate text-[11.5px] text-[#6b7280]">{r.contact}</p>
                    {/* fit bar */}
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#eef1f5]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#126FF6] to-[#69a6ff] transition-[width] duration-700"
                        style={{ width: `${r.score}%` }}
                      />
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-[13px] font-bold text-[#126FF6]">{r.score}</p>
                    <p className="max-w-[120px] truncate text-[10.5px] text-[#8a94a3]">
                      {r.signal}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#eef1f5] bg-[#fbfcfe] px-5 py-3">
              <p className="text-[11.5px] italic text-[#8a94a3]">
                Illustrative sample data — your workspace ranks the companies and
                contacts that match your ICP.
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
