"use client";

import { ArrowRight, MessageCircle, Sparkles, Search } from "lucide-react";
import { Reveal, Eyebrow } from "./ui";

/* ------------------------- ask-your-AI deep links ------------------------- */

/*
 * One tailored prompt per platform, each written from the rep's seat
 * ("I am an SDR…") for how that AI is used: ChatGPT answers workflow
 * questions, Claude stress-tests claims, and Perplexity searches the
 * live web (so it gets the comparison-style query with the site linked).
 * All prefilled, so one click starts the convo.
 */
const askLinks = [
  {
    label: "Ask ChatGPT",
    icon: <Sparkles size={16} />,
    href: `https://chatgpt.com/?q=${encodeURIComponent(
      "I am an SDR running outbound at a B2B company. What is Meridian (an AI prospect research tool that turns public buying signals into researched briefs with sources), and how would it change my weekly prospecting workflow versus manual LinkedIn and Google research?"
    )}`,
  },
  {
    label: "Ask Claude",
    icon: <MessageCircle size={16} />,
    href: `https://claude.ai/new?q=${encodeURIComponent(
      "I am an SDR evaluating Meridian for my sales team: it researches prospects from public data and prepares briefs with available source links and verification notes. What questions should I ask before trusting an AI research tool like this for outbound?"
    )}`,
  },
  {
    label: "Ask Perplexity",
    icon: <Search size={16} />,
    href: `https://www.perplexity.ai/search?q=${encodeURIComponent(
      "I am an SDR researching Meridian — the AI prospect research tool for outbound sales teams. Reviews, pricing, and how it compares to Clay, Apollo and manual LinkedIn research"
    )}`,
  },
];

export function SectionFinalCta({
  signedIn,
  onNavigate,
}: {
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
}) {
  return (
    <section id="cta" className="px-3 pb-16 pt-10 sm:px-4">
      <div className="mx-auto max-w-[1360px]">
        {/* green landscape bookend, echoing the hero */}
        <Reveal>
          <div className="relative overflow-hidden rounded-[44px] bg-[linear-gradient(180deg,#B5DFF1_0%,#CFE9D6_40%,#4C925B_78%,#2E7C48_100%)] px-6 py-24 text-center sm:py-28">
            {/* clouds */}
            <div className="vos-cloud-a pointer-events-none absolute left-[8%] top-10 h-14 w-64 rounded-full bg-white/55 blur-2xl" />
            <div className="vos-cloud-b pointer-events-none absolute right-[10%] top-20 h-12 w-72 rounded-full bg-white/50 blur-2xl" />
            {/* tiny hills on the horizon */}
            <svg
              viewBox="0 0 1440 240"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-40 w-full"
            >
              <path
                d="M0,120 C220,60 480,110 760,80 C1020,55 1220,100 1440,70 L1440,240 L0,240 Z"
                fill="#3D8C51"
                opacity="0.85"
              />
              <path
                d="M0,180 C260,120 520,160 820,140 C1100,122 1300,150 1440,135 L1440,240 L0,240 Z"
                fill="#277040"
              />
            </svg>

            <div className="relative">
              <Eyebrow tone="white">Ready when you are</Eyebrow>
              <h2 className="mx-auto mt-6 max-w-3xl text-[clamp(44px,6vw,84px)] font-semibold leading-[1.02] tracking-[-0.03em] text-white drop-shadow-[0_2px_18px_rgba(18,58,34,0.28)]">
                Your next call starts with a brief.
              </h2>
              <p className="mx-auto mt-5 max-w-xl text-[19px] leading-relaxed text-white/95">
                Bring one lead. Leave with{" "}
                <span className="font-semibold">research and a draft</span>.
              </p>

              <div className="mt-9 flex justify-center">
                <button
                  onClick={() => onNavigate(signedIn ? "app" : "signup")}
                  className="inline-flex h-[52px] cursor-pointer items-center gap-2.5 rounded-full bg-white px-8 text-[16.5px] font-semibold text-[#131512] shadow-[0_1px_2px_rgba(21,74,42,0.14),0_14px_34px_-10px_rgba(21,74,42,0.35)] transition-all duration-200 hover:-translate-y-0.5"
                >
                  {signedIn ? "Open workspace" : "Start free trial"}
                  <ArrowRight size={17} className="opacity-70" />
                </button>
              </div>
              <p className="mt-5 text-[13px] font-medium text-white/85">
                Start for free today. No credit card required.
              </p>
            </div>
          </div>
        </Reveal>

        {/* ask-your-AI strip on cream */}
        <Reveal delay={0.08} className="mt-5">
          <div className="rounded-[36px] bg-[#F4F1E8] px-6 py-9 text-center">
            <h3 className="text-[20px] font-semibold tracking-[-0.01em] text-[#131512]">
              Still deciding? Ask your AI.
            </h3>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {askLinks.map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-[#ECEAE1] bg-white px-5 text-[14.5px] font-medium text-[#131512] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_26px_-12px_rgba(19,21,18,0.25)]"
                >
                  {l.icon}
                  {l.label}
                </a>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
