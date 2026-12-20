"use client";

import { ArrowRight } from "lucide-react";
import { Reveal } from "./ui";
import HeroAurora from "./hero-aurora";
import { ResearchBox } from "./research-box";

type NavTarget = "pricing" | "login" | "signup" | "app";

/* ------------------------- floating hero toys ------------------------- */
/* Small illustrated props that echo the product story: find, research,
   draft. Rendered as inline SVG so no image assets are shipped.        */

function ToyMagnifier() {
  return (
    <svg viewBox="0 0 96 96" fill="none" aria-hidden="true" className="h-full w-full">
      <circle cx="42" cy="40" r="26" fill="#ffffff" />
      <circle cx="42" cy="40" r="26" stroke="#126FF6" strokeWidth="9" />
      <circle cx="42" cy="40" r="17" fill="#A9D8F3" />
      <circle cx="47" cy="35" r="6" fill="#F59E4C" />
      <rect
        x="58"
        y="58"
        width="30"
        height="11"
        rx="5.5"
        transform="rotate(45 58 58)"
        fill="#2B6CB0"
      />
    </svg>
  );
}

function ToyPlane() {
  return (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden="true" className="h-full w-full">
      <path d="M8 62 L112 18 L74 96 L56 68 Z" fill="#ffffff" />
      <path d="M56 68 L112 18 L64 60 Z" fill="#D7E7F4" />
      <path d="M56 68 L74 96 L60 74 Z" fill="#B9D6EC" />
    </svg>
  );
}

function ToyEnvelope() {
  return (
    <svg viewBox="0 0 120 88" fill="none" aria-hidden="true" className="h-full w-full">
      <rect x="4" y="10" width="112" height="70" rx="12" fill="#ffffff" />
      <path d="M4 22 L60 54 L116 22" stroke="#D7E7F4" strokeWidth="6" fill="none" />
      <circle cx="60" cy="56" r="9" fill="#DDE64F" />
    </svg>
  );
}

function ToySteps() {
  return (
    <svg viewBox="0 0 132 108" fill="none" aria-hidden="true" className="h-full w-full">
      <rect x="10" y="72" width="26" height="26" rx="7" fill="#F5A34C" />
      <rect x="46" y="54" width="26" height="44" rx="7" fill="#DDE64F" />
      <rect x="82" y="30" width="26" height="68" rx="7" fill="#126FF6" />
      <circle cx="95" cy="18" r="8" fill="#F0592A" />
    </svg>
  );
}

/* --------------------------------- hero ----------------------------------- */

export default function Hero({
  signedIn,
  onNavigate,
}: {
  signedIn: boolean;
  onNavigate: (view: NavTarget) => void;
}) {
  return (
    <>
      {/* -------------------- illustrated landscape -------------------- */}
      <section className="relative overflow-hidden">
        {/* sky */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#9ECFEB_0%,#C4E4DF_34%,#E4F1DF_62%,#EDF3E1_100%)]" />
        {/* cemiar-style living background: drifting aurora fields that lean
            toward the cursor, with a warm glow tracking the pointer */}
        <HeroAurora />
        {/* soft sun glow */}
        <div className="pointer-events-none absolute left-1/2 top-[-260px] h-[460px] w-[820px] -translate-x-1/2 rounded-full bg-white/55 blur-[110px]" />

        {/* drifting clouds */}
        <div className="vos-cloud-a pointer-events-none absolute left-[6%] top-[90px] h-16 w-72 rounded-full bg-white/60 blur-2xl" />
        <div className="vos-cloud-b pointer-events-none absolute right-[10%] top-[52px] h-14 w-80 rounded-full bg-white/55 blur-2xl" />
        <div className="vos-cloud-a pointer-events-none absolute left-[42%] top-[150px] h-12 w-56 rounded-full bg-white/45 blur-2xl" />

        {/* rolling hills */}
        <svg
          viewBox="0 0 1440 620"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[560px] w-full sm:h-[540px]"
        >
          <defs>
            <linearGradient id="vos-hill-far" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#A6CB92" />
              <stop offset="1" stopColor="#8DBC85" />
            </linearGradient>
            <linearGradient id="vos-hill-mid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#69A96F" />
              <stop offset="1" stopColor="#4C925B" />
            </linearGradient>
            <linearGradient id="vos-hill-near" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3D8C51" />
              <stop offset="1" stopColor="#277040" />
            </linearGradient>
          </defs>
          <path
            d="M0,260 C180,150 400,210 640,170 C880,130 1100,200 1440,140 L1440,620 L0,620 Z"
            fill="url(#vos-hill-far)"
          />
          <path
            d="M0,380 C220,280 460,330 720,300 C980,270 1200,330 1440,290 L1440,620 L0,620 Z"
            fill="url(#vos-hill-mid)"
          />
          <path
            d="M0,500 C240,420 520,470 820,440 C1100,415 1300,460 1440,430 L1440,620 L0,620 Z"
            fill="url(#vos-hill-near)"
          />
        </svg>

        {/* floating props */}
        <div
          className="vos-float-a pointer-events-none absolute left-[3%] top-[30%] hidden h-24 w-24 opacity-95 drop-shadow-[0_14px_24px_rgba(21,74,42,0.22)] lg:block"
          aria-hidden="true"
        >
          <ToyMagnifier />
        </div>
        <div
          className="vos-float-b pointer-events-none absolute right-[5%] top-[11%] hidden h-28 w-28 opacity-95 drop-shadow-[0_14px_24px_rgba(21,74,42,0.22)] lg:block"
          aria-hidden="true"
        >
          <ToyPlane />
        </div>
        <div
          className="vos-float-c pointer-events-none absolute right-[2.5%] top-[32%] hidden h-[72px] w-[100px] opacity-95 drop-shadow-[0_14px_24px_rgba(21,74,42,0.22)] 2xl:block"
          aria-hidden="true"
        >
          <ToyEnvelope />
        </div>
        <div
          className="vos-float-b pointer-events-none absolute right-[18%] top-[13%] hidden h-24 w-28 opacity-95 drop-shadow-[0_14px_24px_rgba(21,74,42,0.22)] lg:block"
          aria-hidden="true"
        >
          <ToySteps />
        </div>

        {/* copy, Clay-style: headline low-left, pitch + CTAs right */}
        <div className="relative mx-auto grid w-full max-w-[1360px] grid-cols-1 gap-10 px-5 pb-24 pt-40 sm:pt-56 md:grid-cols-[1.35fr_0.85fr] md:items-end md:pb-28">
          <Reveal>
            <div className="inline-flex items-center gap-2.5 rounded-full bg-white/90 py-1.5 pl-3 pr-4 text-[13px] font-medium text-[#2c4632] shadow-[0_1px_2px_rgba(21,74,42,0.12)]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#126FF6] opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#126FF6]" />
              </span>
              AI research agent for B2B sales teams
            </div>

            <h1 className="mt-6 text-[clamp(48px,6.6vw,88px)] font-semibold leading-[1] tracking-[-0.035em] text-white drop-shadow-[0_2px_20px_rgba(18,58,34,0.28)] lg:whitespace-nowrap">
              Know who to call.
              <br />
              And exactly why.
            </h1>
          </Reveal>

          <Reveal delay={0.08}>
            <div className="md:pb-2">
              <p className="max-w-md text-[18px] leading-relaxed text-white drop-shadow-[0_1px_10px_rgba(18,58,34,0.35)] sm:text-[19px]">
                Meridian takes your lead list, researches every prospect across
                public sources, and hands you a brief you can verify — plus a
                draft first email that explains why you&rsquo;re reaching out.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  onClick={() => {
                    if (signedIn) return onNavigate("app");
                    onNavigate("signup");
                  }}
                  className="inline-flex h-[52px] cursor-pointer items-center justify-center gap-2.5 rounded-full bg-white px-7 text-[16.5px] font-semibold text-[#131512] shadow-[0_1px_2px_rgba(21,74,42,0.14),0_14px_34px_-10px_rgba(21,74,42,0.35)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_1px_2px_rgba(21,74,42,0.14),0_20px_44px_-12px_rgba(21,74,42,0.4)]"
                >
                  {signedIn ? "Open workspace" : "Start free trial"}
                  <ArrowRight size={17} className="opacity-70" />
                </button>
                <a
                  href="#product"
                  className="vos-btn-lime inline-flex h-[52px] items-center justify-center gap-2.5 rounded-full px-7 text-[16.5px] font-semibold transition-all duration-200 hover:-translate-y-0.5"
                >
                  See a sample brief
                  <ArrowRight size={17} className="opacity-70" />
                </a>
              </div>

              <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium text-white/85">
                <span>Free to start — no credit card</span>
                <span className="h-1 w-1 rounded-full bg-white/50" />
                <span>Every claim linked to its source</span>
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* -------------------- white trust card, overlapping -------------------- */}
      <div className="relative z-10 -mt-10 px-3 sm:px-4">
        <div className="mx-auto max-w-[1360px] rounded-t-[44px] border-x border-t border-[#ECEAE1] bg-white px-5 pb-8 pt-12 sm:px-10 sm:pt-14">
          <Reveal className="text-center">
            <p className="mx-auto max-w-3xl text-[clamp(22px,2.7vw,31px)] font-medium leading-snug tracking-[-0.015em] text-[#131512]">
              Built with outbound sales teams during the beta.{" "}
              <span className="text-[#126FF6]">
                Made for reps who do their homework.
              </span>
            </p>
          </Reveal>

          <Reveal delay={0.08} className="mt-9">
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                {
                  n: "01",
                  title: "Paste your lead list",
                  sub: "CSV import, your Apollo or Lusha key, or describe your buyer.",
                },
                {
                  n: "02",
                  title: "Meridian researches each prospect",
                  sub: "Public sources, checked against what you sell, evidence linked.",
                },
                {
                  n: "03",
                  title: "Call with a source-backed brief",
                  sub: "Fit reasoning, findings and a draft first email, ready to review.",
                },
              ].map((s) => (
                <div
                  key={s.n}
                  className="rounded-[20px] border border-[#ECEAE1] bg-[#FBFAF5] p-5 text-left transition-colors duration-200 hover:border-[#dcd9cc]"
                >
                  <div className="flex items-center gap-3">
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-[#126FF6] text-[12px] font-bold text-white">
                      {s.n.slice(1)}
                    </span>
                    <p className="text-[15.5px] font-semibold text-[#131512]">
                      {s.title}
                    </p>
                  </div>
                  <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#6f756e]">
                    {s.sub}
                  </p>
                </div>
              ))}
            </div>
          </Reveal>

          {/* Ask your AI: describe an ICP, watch the agent run, get 3
              sample prospects with source-linked briefs. Free, no signup. */}
          <ResearchBox />

          <p className="mt-7 text-center text-[12.5px] text-[#8a8f88]">
            0 emails sent automatically, ever · 100% of claims in a brief link
            to their source · Your list stays yours
          </p>
        </div>
      </div>
    </>
  );
}
