"use client";

import { ArrowRight, MessageCircle, Sparkles, Search } from "lucide-react";
import { Reveal } from "./ui";

/* ------------------------- ask-your-AI deep links ------------------------- */

const PROMPT = encodeURIComponent(
  "What is Meridian, the AI prospect research tool that turns buying signals into researched briefs for outbound sales teams?"
);

const askLinks = [
  {
    label: "Ask ChatGPT",
    icon: <Sparkles size={16} />,
    href: `https://chatgpt.com/?q=${PROMPT}`,
  },
  {
    label: "Ask Claude",
    icon: <MessageCircle size={16} />,
    href: `https://claude.ai/new?q=${PROMPT}`,
  },
  {
    label: "Ask Perplexity",
    icon: <Search size={16} />,
    href: `https://www.perplexity.ai/search?q=${PROMPT}`,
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
    <section id="cta" className="px-4 pb-24 pt-16">
      <div className="mx-auto max-w-5xl text-center">
        <Reveal>
          <h2 className="text-[clamp(40px,6vw,76px)] font-semibold leading-[1.12] tracking-[-0.025em] text-[#101318]">
            Press{" "}
            <span className="vos-keycap mx-1 h-[64px] w-[64px] text-[24px] font-semibold text-[#101318] sm:h-[72px] sm:w-[72px]">
              ⌘K
            </span>{" "}
            and know who to call.
          </h2>
        </Reveal>

        <Reveal delay={0.1}>
          <p className="mt-6 text-[clamp(22px,3vw,30px)] text-[#8a94a3]">
            Every <span className="font-bold text-[#101318]">call</span> starts
            with a <span className="font-bold text-[#101318]">brief</span>.
          </p>
        </Reveal>

        <Reveal delay={0.18}>
          <div className="mt-10">
            <button
              onClick={() => onNavigate(signedIn ? "app" : "signup")}
              className="inline-flex h-[52px] cursor-pointer items-center gap-2.5 rounded-full bg-white px-7 text-[17px] font-medium text-[#0a0a0a] shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_1px_2px_rgba(15,23,42,0.06),0_10px_32px_rgba(15,23,42,0.14)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(15,23,42,0.08),0_2px_4px_rgba(15,23,42,0.06),0_18px_44px_-8px_rgba(15,23,42,0.22)]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#126FF6]" />
              Find 3 prospects free
              <ArrowRight size={16} className="text-[#126FF6]" />
            </button>
          </div>
        </Reveal>

        {/* ask your AI card */}
        <Reveal delay={0.24} className="mt-20">
          <div className="relative mx-auto max-w-4xl overflow-hidden rounded-[32px] bg-gradient-to-b from-[#79b1e4] via-[#a5cded] to-[#e6f1fa] px-6 py-20 shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_30px_80px_-24px_rgba(15,23,42,0.3)]">
            <div className="vos-cloud-a pointer-events-none absolute left-[10%] top-8 h-20 w-72 rounded-full bg-white/45 blur-2xl" />
            <div className="vos-cloud-b pointer-events-none absolute right-[8%] top-24 h-24 w-80 rounded-full bg-white/40 blur-2xl" />
            {/* sea horizon */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent via-[#bcd9ef]/70 to-[#9cc3e4]" />

            <div className="relative">
              <h3 className="text-[clamp(26px,3.6vw,38px)] font-semibold text-white drop-shadow-[0_2px_12px_rgba(15,40,80,0.35)]">
                Still deciding? Ask your AI.
              </h3>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                {askLinks.map((l) => (
                  <a
                    key={l.label}
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-white/70 bg-white/60 px-5 text-[14.5px] font-medium text-[#0f2b52] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/80"
                  >
                    {l.icon}
                    {l.label}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
