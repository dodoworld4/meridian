"use client";

import { Database, FileSpreadsheet, Globe, Mail } from "lucide-react";
import { Reveal } from "./ui";

/* ------------------- data in / out strip (honest labels) ------------------- */

const inputs = [
  { icon: <Globe size={15} />, label: "Apollo" },
  { icon: <Database size={15} />, label: "Lusha" },
  { icon: <FileSpreadsheet size={15} />, label: "CSV import" },
  { icon: <Globe size={15} />, label: "Describe your buyer" },
];

const outputs = [
  { icon: <FileSpreadsheet size={15} />, label: "Researched briefs" },
  { icon: <Mail size={15} />, label: "Draft first emails" },
  { icon: <FileSpreadsheet size={15} />, label: "CSV export" },
];

export function IntegrationsStrip() {
  return (
    <section className="px-4 pb-4 pt-10">
      <Reveal className="mx-auto max-w-5xl">
        <div className="flex flex-col items-center gap-6 rounded-[28px] border border-[#e9edf3] bg-gradient-to-b from-[#f8fbff] to-white px-6 py-8 md:flex-row md:justify-between md:gap-4">
          <div className="text-center md:text-left">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#9aa0a6]">
              Bring leads in from
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 md:justify-start">
              {inputs.map((i) => (
                <span
                  key={i.label}
                  className="inline-flex items-center gap-2 rounded-full border border-[#e2e6ec] bg-white px-4 py-2 text-[13.5px] font-medium text-[#111827] shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                >
                  <span className="text-[#126FF6]">{i.icon}</span>
                  {i.label}
                </span>
              ))}
            </div>
          </div>

          <span className="hidden h-10 w-px bg-[#e5e7eb] md:block" />

          <div className="text-center md:text-right">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#9aa0a6]">
              Leave with
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 md:justify-end">
              {outputs.map((o) => (
                <span
                  key={o.label}
                  className="inline-flex items-center gap-2 rounded-full border border-[#126FF6]/25 bg-[#f0f6ff] px-4 py-2 text-[13.5px] font-medium text-[#126FF6]"
                >
                  {o.icon}
                  {o.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
