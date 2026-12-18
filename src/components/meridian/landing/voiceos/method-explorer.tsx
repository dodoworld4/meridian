"use client";

import { useState } from "react";
import { ArrowRight, Check, ExternalLink, FileSearch, Mail, Target, Users } from "lucide-react";

/*
 * Interactive "how it works" explorer in the VoiceOS look:
 * numbered steps on the left, a window card with the example on the right.
 */

const steps = [
  { title: "Define your buyer", icon: Target, label: "Targeting", description: "Describe what you sell and the people who buy it. Refine roles, regions and company size before searching.", detail: "Sales leaders at UK software companies", rows: ["Role · VP of Sales", "Region · United Kingdom", "Company · B2B software"] },
  { title: "Find the right people", icon: Users, label: "Prospect list", description: "Review named prospects against your brief. Check the role, company and available evidence before adding someone to a campaign.", detail: "Example prospect shortlist", rows: ["Avery Shah · VP of Sales", "Morgan Lee · Head of Revenue", "Elena Park · Sales Director"] },
  { title: "Check the evidence", icon: FileSearch, label: "Research brief", description: "Read the source alongside each finding. Separate observed signals from assumptions and note what needs verification.", detail: "Avery Shah · Northline", rows: ["Signal · Open sales roles", "Source · Company careers page", "Verify · Is the team expanding?"] },
  { title: "Prepare outreach", icon: Mail, label: "Email draft", description: "Use the brief to prepare a relevant first message. Review the draft and send through a connected mailbox when ready.", detail: "To · Avery Shah", rows: ["Subject · Growing your sales team", "Hi Avery, I noticed your team is hiring.", "Review draft before sending"] },
];

export function MethodExplorer() {
  const [active, setActive] = useState(0);
  const step = steps[active];
  const Icon = step.icon;
  return (
    <section aria-labelledby="method-title" className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-[#126FF6]">
          How Meridian works
        </p>
        <h2 id="method-title" className="mt-4 text-[clamp(30px,4.6vw,52px)] font-semibold leading-[1.05] tracking-[-0.02em] text-[#0a0a0a]">
          From buyer brief to first conversation.
        </h2>
        <p className="mt-5 text-[17px] leading-relaxed text-[#4b5563]">
          Follow an example through the sales workflow. Select any step to explore it.
        </p>
      </div>

      <div className="mt-12 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="flex flex-col gap-3" role="group" aria-label="Sales workflow steps">
          {steps.map(({ title, description, icon: StepIcon }, i) => (
            <button
              key={title}
              type="button"
              onClick={() => setActive(i)}
              aria-pressed={active === i}
              className={`rounded-3xl border p-5 text-left transition-all duration-200 ${
                active === i
                  ? "vos-shadow-lift border-transparent bg-white"
                  : "border-[#eef0f3] bg-white hover:border-[#dfe4ea]"
              }`}
            >
              <span className="flex items-center gap-3">
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
                    active === i ? "bg-[#126FF6] text-white" : "bg-[#eaf3ff] text-[#126FF6]"
                  }`}
                >
                  <StepIcon size={19} aria-hidden />
                </span>
                <strong className="text-[15px] font-semibold text-[#0a0a0a]">
                  {String(i + 1).padStart(2, "0")} · {title}
                </strong>
              </span>
              {active === i && (
                <span className="mt-3 block pl-[52px] text-[14px] leading-relaxed text-[#4b5563]">
                  {description}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-4">
          <div key={active} className="vos-shadow-window overflow-hidden rounded-3xl bg-white">
            <div className="flex items-center justify-between border-b border-[#f1f3f6] px-6 py-4">
              <span className="flex items-center gap-2 font-mono text-[13px] text-[#374151]">
                <Icon size={16} aria-hidden /> {step.label}
              </span>
              <span className="font-mono text-[13px] text-[#9aa0a6]">Example</span>
            </div>
            <div className="p-6 sm:p-7">
              <h3 className="text-[20px] font-semibold tracking-tight text-[#0a0a0a]">{step.detail}</h3>
              <div className="mt-5 space-y-3">
                {step.rows.map((row, i) => (
                  <div
                    key={row}
                    className="vos-panel-chip flex items-center gap-3 rounded-2xl border border-[#e7eefb] px-4 py-3 text-[14.5px] text-[#0a0a0a]"
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#126FF6] text-white">
                      {i === 2 ? <ExternalLink size={13} aria-hidden /> : <Check size={13} aria-hidden />}
                    </span>
                    {row}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between px-2">
            <span className="font-mono text-[13px] text-[#6b7280]">
              Step {active + 1} of {steps.length}
            </span>
            <button
              type="button"
              onClick={() => setActive((active + 1) % steps.length)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#0a0a0a] px-5 py-2.5 text-[14px] font-medium text-white transition-all duration-200 hover:-translate-y-px hover:shadow-[0_8px_20px_rgba(0,0,0,0.3)]"
            >
              {active === steps.length - 1 ? "Start over" : "Next step"}
              <ArrowRight size={15} aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
