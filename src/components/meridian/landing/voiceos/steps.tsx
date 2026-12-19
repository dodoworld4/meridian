"use client";

import { Target, Users, FileSearch, Mail, Link2 } from "lucide-react";
import { Reveal, Eyebrow } from "./ui";

/* ========================= how it works — 4 steps ========================= */

/* tiny inline mock-visuals so each card shows, not just tells */

function VisualList() {
  return (
    <div className="mt-5 space-y-1.5">
      {[
        { name: "Sarah W · VP Sales", on: true },
        { name: "Daniel O · Head of Rev", on: false },
        { name: "Elena K · Sales Dir", on: false },
      ].map((r) => (
        <div
          key={r.name}
          className="flex items-center gap-2 rounded-lg border border-[#eef1f5] bg-white px-2.5 py-1.5"
        >
          <span
            className={`grid h-3.5 w-3.5 place-items-center rounded-[5px] border ${
              r.on ? "border-[#126FF6] bg-[#126FF6]" : "border-[#d5d9df] bg-white"
            }`}
          >
            {r.on && <span className="h-1 w-1 rounded-full bg-white" />}
          </span>
          <span className="truncate text-[10.5px] font-medium text-[#4b5563]">
            {r.name}
          </span>
        </div>
      ))}
    </div>
  );
}

function VisualProgress() {
  return (
    <div className="mt-5 space-y-2">
      {[
        { label: "Sarah W", w: "100%", state: "Brief ready" },
        { label: "Daniel O", w: "62%", state: "Reading sources…" },
        { label: "Elena K", w: "24%", state: "Queued" },
      ].map((r) => (
        <div key={r.label}>
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-medium text-[#4b5563]">{r.label}</span>
            <span className="text-[#9aa0a6]">{r.state}</span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#edf1f7]">
            <div
              className="h-full rounded-full bg-[#126FF6]"
              style={{ width: r.w }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function VisualEvidence() {
  return (
    <div className="mt-5 space-y-1.5">
      {[
        { s: "Careers page", ok: true },
        { s: "Funding news", ok: true },
        { s: "LinkedIn post", ok: true },
      ].map((r) => (
        <div
          key={r.s}
          className="flex items-center justify-between rounded-lg border border-[#eef1f5] bg-white px-2.5 py-1.5"
        >
          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-[#4b5563]">
            <Link2 size={10} className="text-[#126FF6]" />
            {r.s}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${
              r.ok
                ? "bg-[#eaf2ff] text-[#126FF6]"
                : "bg-[#f3f4f6] text-[#9aa0a6]"
            }`}
          >
            verified
          </span>
        </div>
      ))}
    </div>
  );
}

function VisualDraft() {
  return (
    <div className="mt-5 rounded-xl border border-[#126FF6]/25 bg-white p-3 shadow-[0_6px_18px_-10px_rgba(18,111,246,0.4)]">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#126FF6]">
        <Mail size={11} /> Draft first email
      </div>
      <div className="mt-2 space-y-1.5">
        <div className="h-1.5 w-full rounded-full bg-[#e2e8f2]" />
        <div className="h-1.5 w-[88%] rounded-full bg-[#d7e5fb]" />
        <div className="h-1.5 w-[64%] rounded-full bg-[#e2e8f2]" />
      </div>
    </div>
  );
}

const steps = [
  {
    n: "01",
    icon: <Target size={18} />,
    title: "Bring or find leads",
    text: "Import a CSV, connect your Apollo or Lusha API key, or describe your target buyer to discover prospects.",
    visual: <VisualList />,
  },
  {
    n: "02",
    icon: <Users size={18} />,
    title: "Meridian runs the research",
    text: "Select a lead and the agent researches their role, company and public signals against what you sell.",
    visual: <VisualProgress />,
  },
  {
    n: "03",
    icon: <FileSearch size={18} />,
    title: "Check the evidence",
    text: "Review the fit assessment, source links and verification notes. A signal is a reason to investigate, not proof of intent.",
    visual: <VisualEvidence />,
  },
  {
    n: "04",
    icon: <Mail size={18} />,
    title: "Act on the research",
    text: "Edit the draft email, copy it into your sending tool, and track the next step in a campaign. Nothing sends without you.",
    visual: <VisualDraft />,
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
              From a raw lead list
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
              <Reveal key={s.n} delay={i * 0.1} className="h-full">
                <div className="group flex h-full flex-col rounded-3xl border border-white/70 bg-white/85 p-7 shadow-[0_0_0_1px_rgba(15,23,42,0.04),0_14px_36px_-16px_rgba(15,23,42,0.16)] backdrop-blur-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_24px_50px_-16px_rgba(15,23,42,0.24)]">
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
                  <div className="mt-auto">{s.visual}</div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
