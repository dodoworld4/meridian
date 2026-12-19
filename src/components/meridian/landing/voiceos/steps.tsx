"use client";

import { Target, Users, FileSearch, Mail } from "lucide-react";
import { Reveal, Eyebrow } from "./ui";

/* ========================= how it works — 4 steps ========================= */

const steps = [
  {
    n: "01",
    icon: <Target size={18} />,
    title: "Bring or find leads",
    text: "Import a CSV, connect your Apollo or Lusha API key, or describe your target buyer to discover prospects on the web.",
  },
  {
    n: "02",
    icon: <Users size={18} />,
    title: "Run a research brief",
    text: "Select a lead to research their role, company and relevant public signals against what you sell. Adding a lead alone does not run research.",
  },
  {
    n: "03",
    icon: <FileSearch size={18} />,
    title: "Check the evidence",
    text: "Review the fit assessment, available source links and verification notes. A signal is a reason to investigate, not proof someone wants to buy.",
  },
  {
    n: "04",
    icon: <Mail size={18} />,
    title: "Act on the research",
    text: "Draft and edit an email, then copy it into your sending tool or export campaign data. Keep lead statuses and notes in Meridian. Drafting does not send an email.",
  },
];

export function SectionSteps() {
  return (
    <section id="workflow" className="px-3 py-14 sm:px-4">
      <div className="vos-panel-sky mx-auto max-w-[1360px] rounded-[48px] px-6 py-20 sm:px-14 sm:py-24 lg:px-20">
        <div className="mx-auto max-w-6xl">
          <Reveal className="text-center">
            <Eyebrow>How Meridian works</Eyebrow>
            <h2 className="mt-4 text-[clamp(40px,5.6vw,68px)] font-bold leading-[1.04] tracking-[-0.03em] text-[#101318]">
              From your lead list
              <br />
              to a prepared first email.
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-[18px] text-[#5f6b7c]">
              One workspace for the research and follow-through before outreach.
              You review the evidence and decide who deserves a conversation.
            </p>
          </Reveal>

          <div className="mt-14 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {steps.map((s, i) => (
              <Reveal key={s.n} delay={i * 0.1}>
                <div className="group h-full rounded-3xl border border-white/70 bg-white/80 p-7 shadow-[0_0_0_1px_rgba(15,23,42,0.04),0_14px_36px_-16px_rgba(15,23,42,0.16)] backdrop-blur-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_24px_50px_-16px_rgba(15,23,42,0.24)]">
                  <div className="flex items-center justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#eaf2ff] text-[#126FF6] shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
                      {s.icon}
                    </span>
                    <span className="font-mono text-[13px] font-medium tracking-wide text-[#a9b6c8]">
                      {s.n}
                    </span>
                  </div>
                  <h3 className="mt-5 text-[18px] font-semibold text-[#101318]">
                    {s.title}
                  </h3>
                  <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#6b7280]">
                    {s.text}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
