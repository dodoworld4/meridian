"use client";

import { ArrowRight, MessageCircle, Search, Sparkles } from "lucide-react";
import { Reveal, Eyebrow } from "./ui";

const site = "https://meridian-one-flame.vercel.app";
const askLinks = [
  {
    name: "Ask ChatGPT",
    Icon: Sparkles,
    href: `https://chatgpt.com/?q=${encodeURIComponent(`What does Meridian (${site}) do for B2B sales teams, and where would it fit in a workflow that already uses Apollo?`)}`,
  },
  {
    name: "Ask Claude",
    Icon: MessageCircle,
    href: `https://claude.ai/new?q=${encodeURIComponent(`Help me evaluate Meridian (${site}) for prospect research. What should I check in its sources, fit assessment and email drafts during a trial?`)}`,
  },
  {
    name: "Ask Perplexity",
    Icon: Search,
    href: `https://www.perplexity.ai/search?q=${encodeURIComponent(`Use ${site} as the product reference. Compare Meridian's prospect research workflow with Apollo and Clay and cite your sources.`)}`,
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
          <Eyebrow>Ready when you are</Eyebrow>
          <h2 className="mt-4 text-[clamp(40px,6vw,76px)] font-semibold leading-[1.12] tracking-[-0.025em] text-[#101318]">
            Your next call
            <br className="hidden sm:block" /> starts with a brief.
          </h2>
        </Reveal>

        <Reveal delay={0.1}>
          <p className="mt-6 text-[clamp(22px,3vw,30px)] text-[#8a94a3]">
            Bring one lead. Leave with{" "}
            <span className="font-bold text-[#101318]">
              research and a draft
            </span>
            .
          </p>
        </Reveal>

        <Reveal delay={0.18}>
          <div className="mt-10">
            <button
              onClick={() => onNavigate(signedIn ? "app" : "signup")}
              data-magnetic
              className="vos-btn-blue inline-flex h-[52px] cursor-pointer items-center gap-2.5 rounded-full px-8 text-[16.5px] font-semibold text-white transition-all duration-200 hover:-translate-y-0.5"
            >
              {signedIn ? "Open workspace" : "Start free trial"}
              <ArrowRight size={17} className="opacity-90" />
            </button>
            <p className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[13px] text-[#8a94a3]">
              <span>Free to start — no credit card</span>
              <span className="h-1 w-1 rounded-full bg-[#d3d8de]" />
              <span>Every claim linked to its source</span>
            </p>
          </div>
        </Reveal>
        <Reveal delay={0.1} className="mt-14">
          <section aria-labelledby="ask-meridian-ai" className="rounded-3xl border border-[#dbe8fa] bg-gradient-to-br from-[#edf5ff] via-white to-[#eeedff] px-5 py-9 shadow-sm">
            <h3 id="ask-meridian-ai" className="text-xl font-semibold text-[#101318]">Still deciding? Ask your AI.</h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#475569]">Open a prepared question about Meridian in the assistant you use.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {askLinks.map(({ name, Icon, href }) => (
                <a key={name} href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#dbe4f0] bg-white px-5 text-sm font-medium text-[#183458] transition-colors hover:border-[#126ff6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#126ff6]">
                  <Icon size={16} aria-hidden /> {name}
                </a>
              ))}
            </div>
          </section>
        </Reveal>
      </div>
    </section>
  );
}
