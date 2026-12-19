"use client";

import { ArrowRight } from "lucide-react";
import { Reveal, Eyebrow } from "./ui";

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
      </div>
    </section>
  );
}
