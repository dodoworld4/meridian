"use client";

import { ArrowRight, Target } from "lucide-react";
import HeroDemo from "./hero-demo";
import { Reveal } from "./ui";

type NavTarget = "pricing" | "login" | "signup" | "app";

/* --------------------------------- hero ----------------------------------- */

export default function Hero({
  signedIn,
  onNavigate,
}: {
  signedIn: boolean;
  onNavigate: (view: NavTarget) => void;
}) {
  return (
    <section className="relative overflow-hidden pt-32 sm:pt-36">
      {/* top sky wash that grounds the headline */}
      <div className="vos-hero-glow pointer-events-none absolute inset-x-0 top-0 h-[620px]" />
      {/* faint corner clouds */}
      <div className="pointer-events-none absolute -left-32 top-24 h-72 w-[420px] rounded-full bg-[#dcf0ff]/60 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 top-64 h-72 w-[420px] rounded-full bg-[#e8f2ff]/60 blur-3xl" />

      <div className="relative flex flex-col items-center px-4 text-center">
        <Reveal>
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[#e2e6ec] bg-white/85 py-1.5 pl-3 pr-4 text-[13px] font-medium text-[#374151] shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur-sm">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#126FF6] opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#126FF6]" />
            </span>
            AI research agent for B2B sales teams
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <h1 className="mt-6 text-[clamp(52px,8.5vw,100px)] font-bold leading-[1.02] tracking-[-0.03em] text-[#0a0a0a]">
            Know who to call.
            <br />
            <span className="bg-gradient-to-r from-[#126FF6] via-[#3d8bff] to-[#126FF6] bg-clip-text text-transparent">
              And exactly why.
            </span>
          </h1>
        </Reveal>

        <Reveal delay={0.16}>
          <p className="mx-auto mt-6 max-w-2xl text-[18px] leading-relaxed text-[#374151] sm:text-[20px]">
            Meridian takes your lead list, researches every prospect across
            public sources, and writes a one-page brief — every claim linked to
            where it came from — plus a draft first email that explains why
            you&rsquo;re reaching out.
          </p>
        </Reveal>

        <Reveal delay={0.22}>
          <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row">
            <button
              onClick={() => {
                if (signedIn) return onNavigate("app");
                onNavigate("signup");
              }}
              className="vos-btn-blue inline-flex h-[52px] cursor-pointer items-center gap-2.5 rounded-full px-8 text-[16.5px] font-semibold text-white transition-all duration-200 hover:-translate-y-0.5"
            >
              <Target size={18} />
              {signedIn ? "Open workspace" : "Start free trial"}
              <ArrowRight size={17} className="opacity-90" />
            </button>
            <a
              href="#product"
              className="vos-shadow-soft inline-flex h-[52px] items-center gap-2 rounded-full bg-white px-7 text-[16.5px] font-medium text-[#0a0a0a] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_2px_4px_rgba(15,23,42,0.05),0_16px_36px_-12px_rgba(15,23,42,0.2)]"
            >
              See a sample brief
              <ArrowRight size={16} className="text-[#9aa0a6]" />
            </a>
          </div>
        </Reveal>

        {/* 3-step mini strip: answers "what does it do" in one glance */}
        <Reveal delay={0.28} className="mt-10 w-full">
          <div className="vos-shadow-soft mx-auto flex max-w-3xl flex-col items-stretch justify-center gap-2 rounded-[24px] border border-[#e9edf3] bg-white/85 px-4 py-3.5 backdrop-blur-sm sm:flex-row sm:items-center sm:gap-3 sm:px-6">
            {[
              { n: "1", label: "Paste your lead list" },
              { n: "2", label: "Meridian researches each prospect" },
              { n: "3", label: "Call with a source-backed brief" },
            ].map((s, i) => (
              <div key={s.n} className="flex items-center justify-center gap-3">
                {i > 0 && (
                  <span className="hidden text-[15px] leading-none text-[#c3c9d1] sm:block">
                    →
                  </span>
                )}
                <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-[#126FF6] text-[11px] font-bold text-white">
                    {s.n}
                  </span>
                  <span className="text-[14px] font-medium text-[#111827]">
                    {s.label}
                  </span>
                </span>
              </div>
            ))}
          </div>
          <p className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[13px] text-[#8a94a3]">
            <span>Free to start — no credit card</span>
            <span className="h-1 w-1 rounded-full bg-[#d3d8de]" />
            <span>Every claim linked to its source</span>
            <span className="h-1 w-1 rounded-full bg-[#d3d8de]" />
            <span>Cancel anytime</span>
          </p>
        </Reveal>

        <Reveal delay={0.34} className="mt-14 w-full">
          <HeroDemo />
          <p className="mt-3 text-center text-[11px] italic text-[#9aa0a6]">
            A sample research run, played live — select leads, run the agent,
            review the brief. This is the workspace you log into.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
