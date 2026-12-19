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
    <section className="px-3 pb-4 pt-10 sm:px-4">
      <Reveal className="mx-auto max-w-[1360px]">
        <div className="flex flex-col items-center gap-6 rounded-[32px] border border-[#ECEAE1] bg-white px-6 py-8 md:flex-row md:justify-between md:gap-4">
          <div className="text-center md:text-left">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8a8f88]">
              Bring leads in from
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 md:justify-start">
              {inputs.map((i) => (
                <span
                  key={i.label}
                  className="inline-flex items-center gap-2 rounded-full border border-[#ECEAE1] bg-[#FBFAF5] px-4 py-2 text-[13.5px] font-medium text-[#131512]"
                >
                  <span className="text-[#126FF6]">{i.icon}</span>
                  {i.label}
                </span>
              ))}
            </div>
          </div>

          <span className="hidden h-10 w-px bg-[#ECEAE1] md:block" />

          <div className="text-center md:text-right">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8a8f88]">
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
