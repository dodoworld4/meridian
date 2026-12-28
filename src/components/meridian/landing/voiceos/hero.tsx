"use client";

import { ArrowRight, Target } from "lucide-react";
import DeferredHeroDemo from "./deferred-hero-demo";
import LightWarpHero from "./light-warp-hero";
import { ResearchBox } from "./research-box";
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
      {/* HorizonX "Light Warp" shader stage: warm light streaks rushing
          through a bent hourglass with chromatic fringes and stardust,
          over a near-black field, fading into the white page below the
          call-to-action row (light-warp-hero.tsx). */}
      <LightWarpHero />

      <div className="relative flex flex-col items-center px-4 text-center">
        <Reveal>
          <div className="inline-flex items-center gap-2.5 rounded-full border border-white/20 bg-[#0f0f10]/60 py-1.5 pl-3 pr-4 text-[13px] font-medium text-[#e6eeed] shadow-[0_1px_2px_rgba(0,0,0,0.35)] backdrop-blur-sm">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#126FF6] opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#126FF6]" />
            </span>
            AI research agent for B2B sales teams
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <h1 className="mt-6 text-[clamp(52px,8.5vw,100px)] font-bold leading-[1.02] tracking-[-0.03em] text-white">
            Know who to call.
            <br />
            <span className="bg-gradient-to-r from-[#4d9bff] via-[#8ec2ff] to-[#4d9bff] bg-clip-text text-transparent">
              And exactly why.
            </span>
          </h1>
        </Reveal>

        <Reveal delay={0.16}>
          <p className="mx-auto mt-6 max-w-2xl text-[18px] leading-relaxed text-[#d4dfdd] sm:text-[20px]">
            Meridian takes your lead list, researches every prospect across
            public sources, and writes a one-page brief with every claim linked to
            where it came from, plus a draft first email that explains why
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
              data-magnetic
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
              <ArrowRight size={16} className="text-[#667085]" />
            </a>
          </div>
        </Reveal>

        {/* try-it box: describe your ICP, get 3 sample prospects + briefs */}
        <ResearchBox />

        <Reveal delay={0.34} className="mt-14 w-full">
          <DeferredHeroDemo />
          <p className="mt-3 text-center text-[11px] italic text-[#667085]">
            A sample research run, played live: select leads, run the agent,
            review the brief. This is the workspace you log into.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
