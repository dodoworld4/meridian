"use client";

import { useMemo, useState } from "react";
import { Bookmark, Check, Copy, ExternalLink, Mail, Phone } from "lucide-react";

type DemoLead = {
  id: string;
  name: string;
  title: string;
  company: string;
  score: number;
  statusTone: "amber" | "pos" | "rose";
  meta: string;
  campaign: string;
  email: string;
  phone: string;
  signalHeadline: string;
  signalSource: string;
  signalKind: string;
  signalDate: string;
  whyNow: string;
  whyFit: string;
  opener: string;
  reason: string;
  emailReply: string;
};

const DEMO_LEADS: DemoLead[] = [
  {
    id: "sarah",
    name: "Sarah Whitfield",
    title: "VP Revenue Operations",
    company: "Ledgerline",
    score: 94,
    statusTone: "rose",
    meta: "Overdue · Follow-up scheduled",
    campaign: "Series B Fintech · NA",
    email: "sarah.whitfield@ledgerline.com",
    phone: "+1 (415) 555-0194",
    signalHeadline: "Hiring 3 SDRs and opening a Denver GTM hub",
    signalSource: "ledgerline.com/careers",
    signalKind: "Hiring",
    signalDate: "Dec 18",
    whyNow: "Ledgerline doubled payment volume after Series B and posted three outbound SDR roles last week. Sarah owns tooling decisions before the new hires ramp.",
    whyFit: "Series B fintech in North America, 240 employees, actively expanding outbound team without a dedicated research layer.",
    opener: "Hi Sarah — this is Yash from Meridian. Do you have 30 seconds? I'll be brief.",
    reason: "The reason I'm calling: I saw Ledgerline is hiring 3 SDRs for the new Denver hub, and teams usually hit a research bottleneck right before reps start dialing.",
    emailReply: "Happy to send a short note with two public examples from similar teams. Is sarah.whitfield@ledgerline.com still best?",
  },
  {
    id: "daniel",
    name: "Daniel Okafor",
    title: "Head of Growth",
    company: "Northbeam Pay",
    score: 89,
    statusTone: "amber",
    meta: "Hiring signal · Dec 21",
    campaign: "Series B Fintech · NA",
    email: "daniel@northbeampay.com",
    phone: "+1 (646) 555-0142",
    signalHeadline: "Joined as Head of Growth 6 weeks ago",
    signalSource: "northbeampay.com/team",
    signalKind: "Leadership",
    signalDate: "Dec 21",
    whyNow: "New leaders in seat under 90 days typically audit outbound data and rep ramp speed before Q1 quota locks.",
    whyFit: "Mid-market B2B payments operator hiring its first outbound pod in New York and London.",
    opener: "Hi Daniel — congrats on the move to Northbeam Pay. Got a quick minute?",
    reason: "I work with new growth leaders rebuilding outbound from scratch — wanted to share how teams verify buying signals before their reps pick up the phone.",
    emailReply: "Of course — I'll keep it to one paragraph referencing your Q1 hiring plan. Best address daniel@northbeampay.com?",
  },
  {
    id: "priya",
    name: "Priya Natarajan",
    title: "VP Sales",
    company: "Cobalt Systems",
    score: 88,
    statusTone: "pos",
    meta: "Funding · $12M Series A",
    campaign: "B2B SaaS Founders",
    email: "priya@cobaltsystems.io",
    phone: "+1 (650) 555-0188",
    signalHeadline: "Closed $12M Series A to build outbound pipeline",
    signalSource: "cobaltsystems.io/press",
    signalKind: "Funding",
    signalDate: "Dec 14",
    whyNow: "Announced a $12M Series A with explicit hiring mandate for account executives and SDRs.",
    whyFit: "Developer infrastructure SaaS selling $25k+ ACV contracts to mid-market engineering leaders.",
    opener: "Hi Priya — saw Cobalt's Series A note. Quick question on how the new sales team is prepping call lists?",
    reason: "Most Series A VPs tell us reps spend 30% of every morning hunting for why to call. We turn that into a source-linked queue.",
    emailReply: "Sounds good — I'll send a concise sample brief for one of your target accounts to priya@cobaltsystems.io.",
  },
  {
    id: "elena",
    name: "Elena Kovacs",
    title: "Director of Sales Strategy",
    company: "Harborline",
    score: 83,
    statusTone: "pos",
    meta: "Expansion · DACH & LATAM",
    campaign: "Enterprise Expansion",
    email: "elena.kovacs@harborline.com",
    phone: "+1 (212) 555-0167",
    signalHeadline: "Announced DACH & LATAM market expansion",
    signalSource: "harborline.com/news",
    signalKind: "Expansion",
    signalDate: "Dec 11",
    whyNow: "New territory launches require net-new verified decision-makers instead of recycling stale CRM accounts.",
    whyFit: "Enterprise logistics software expanding outside North America with 4 regional pods.",
    opener: "Hi Elena — quick call about the DACH & LATAM rollout Harborline announced.",
    reason: "When teams enter new regions, territory research takes weeks. Meridian verifies local leaders and public triggers before outreach starts.",
    emailReply: "Gladly — I'll email a short overview to elena.kovacs@harborline.com today.",
  },
];

export function LiveDeskPreview() {
  const [tab, setTab] = useState<"queue" | "hot" | "signals">("queue");
  const [inspectorTab, setInspectorTab] = useState<"brief" | "script">("brief");
  const [selectedId, setSelectedId] = useState(DEMO_LEADS[0].id);
  const [outcomes, setOutcomes] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Record<string, boolean>>({ sarah: true });
  const [copied, setCopied] = useState(false);

  const visibleLeads = useMemo(() => {
    if (tab === "hot") return DEMO_LEADS.filter((l) => l.score >= 85);
    return DEMO_LEADS;
  }, [tab]);

  const active = DEMO_LEADS.find((l) => l.id === selectedId) ?? DEMO_LEADS[0];

  function logOutcome(label: string) {
    setOutcomes((prev) => ({ ...prev, [active.id]: label }));
    const idx = visibleLeads.findIndex((l) => l.id === active.id);
    const next = visibleLeads[idx + 1];
    if (next && label !== "Meeting booked") {
      window.setTimeout(() => setSelectedId(next.id), 220);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#e5e7eb] bg-white text-left shadow-[0_18px_50px_-24px_rgba(17,19,24,0.16),0_1px_2px_rgba(17,19,24,0.04)]">
      {/* Slim app chrome header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] bg-[#f9fafb] px-4 py-2">
        <div className="flex items-center gap-2 text-[11.5px] text-[#6b7280]">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-[#e5e7eb]" />
            <span className="size-2.5 rounded-full bg-[#e5e7eb]" />
            <span className="size-2.5 rounded-full bg-[#e5e7eb]" />
          </span>
          <span className="ml-2 font-medium text-[#111318]">Meridian</span>
          <span>/</span>
          <span>Execution queue</span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded border border-[#e5e7eb] bg-white px-2 py-0.5 font-mono text-[10px] text-[#4b5563]">
          <span className="size-1.5 rounded-full bg-[#10b981]" />
          Interactive preview
        </span>
      </div>

      {/* Compact 1-row Pace Strip */}
      <div className="grid grid-cols-2 border-b border-[#e5e7eb] bg-white sm:grid-cols-5">
        {[
          { label: "Queue due", value: "1", dot: "#e11d48" },
          { label: "Hot 85+", value: "3", dot: "#d97706" },
          { label: "Researched", value: "189", sub: "33%" },
          { label: "Contacted", value: "14", sub: "7%" },
          { label: "Meetings", value: Object.values(outcomes).filter((o) => o === "Meeting booked").length > 0 ? "1" : "0", dot: "#10b981" },
        ].map((item, idx) => (
          <div
            key={item.label}
            className={`flex items-center justify-between gap-2 px-3.5 py-2 text-[11.5px] ${
              idx < 4 ? "border-r border-[#e5e7eb]" : ""
            } ${idx === 4 ? "max-sm:col-span-2 max-sm:border-t" : ""}`}
          >
            <span className="inline-flex items-center gap-1.5 text-[#6b7280]">
              {item.dot && <span className="size-1.5 rounded-full" style={{ background: item.dot }} />}
              {item.label}
            </span>
            <span className="font-mono text-[12px] font-semibold tabular-nums text-[#111318]">
              {item.value}
              {item.sub && <span className="ml-1 font-normal text-[#6b7280]">{item.sub}</span>}
            </span>
          </div>
        ))}
      </div>

      {/* Split-pane Execution Desk */}
      <div className="grid lg:grid-cols-[1.2fr_1fr]">
        {/* Left Queue */}
        <div className="border-b border-[#e5e7eb] lg:border-b-0 lg:border-r">
          <div className="flex items-center gap-1 border-b border-[#e5e7eb] px-3">
            {([
              ["queue", "Call queue", DEMO_LEADS.length],
              ["hot", "Hot 85+", DEMO_LEADS.filter((l) => l.score >= 85).length],
              ["signals", "Signals", DEMO_LEADS.length],
            ] as const).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`relative flex h-9 cursor-pointer items-center gap-1.5 px-2.5 text-[12px] transition-colors ${
                  tab === key ? "font-semibold text-[#111318]" : "font-medium text-[#6b7280] hover:text-[#111318]"
                }`}
              >
                {label}
                <span
                  className={`rounded px-1.5 font-mono text-[9.5px] leading-4 ${
                    tab === key ? "bg-[#111318] text-white" : "bg-[#eff0f3] text-[#6b7280]"
                  }`}
                >
                  {count}
                </span>
                {tab === key && <span className="absolute inset-x-2 -bottom-px h-0.5 bg-[#111318]" />}
              </button>
            ))}
          </div>

          <div className="divide-y divide-[#e5e7eb]">
            {visibleLeads.map((lead) => {
              const isSelected = lead.id === active.id;
              const outcome = outcomes[lead.id];
              const dotColor = lead.statusTone === "rose" ? "#e11d48" : lead.statusTone === "amber" ? "#d97706" : "#10b981";
              return (
                <button
                  key={lead.id}
                  type="button"
                  onClick={() => setSelectedId(lead.id)}
                  className={`relative grid w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left transition-colors ${
                    isSelected ? "bg-[#f3f6ff]" : "bg-white hover:bg-[#f9fafb]"
                  }`}
                >
                  {isSelected && <span className="absolute inset-y-0 left-0 w-[2.5px] bg-[#1d4ed8]" />}
                  <span className="size-1.5 rounded-full" style={{ background: outcome ? "#10b981" : dotColor }} />
                  <span className="min-w-0">
                    <span className="flex items-baseline gap-2">
                      <span className="truncate text-[13px] font-semibold text-[#111318]">{lead.name}</span>
                      <span className="truncate text-[11.5px] text-[#6b7280]">{lead.title} · {lead.company}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] text-[#4b5563]">
                      {outcome ? `Logged: ${outcome}` : tab === "signals" ? lead.signalHeadline : lead.meta}
                    </span>
                  </span>
                  <span
                    className={`inline-flex h-5 min-w-[30px] items-center justify-center rounded-[5px] border px-1.5 font-mono text-[10.5px] font-semibold tabular-nums ${
                      lead.score >= 85
                        ? "border-[#fde68a] bg-[#fffbeb] text-[#b45309]"
                        : "border-[#c7d7fe] bg-[#eff4ff] text-[#1e40af]"
                    }`}
                  >
                    {lead.score}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="hidden items-center justify-between border-t border-[#e5e7eb] bg-[#f9fafb] px-4 py-1.5 text-[10.5px] text-[#6b7280] sm:flex">
            <span>Click any lead to inspect the brief and log an outcome</span>
            <span className="font-mono">Sample data</span>
          </div>
        </div>

        {/* Right Live Inspector */}
        <div className="flex flex-col bg-white">
          <div className="border-b border-[#e5e7eb] px-4 py-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="truncate text-[14px] font-semibold text-[#111318]">{active.name}</h3>
                  <span className="rounded-[5px] border border-[#fde68a] bg-[#fffbeb] px-1.5 font-mono text-[10px] font-semibold text-[#b45309]">
                    {active.score}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11.5px] text-[#6b7280]">{active.title} · {active.company}</p>
              </div>
              <button
                type="button"
                aria-label="Bookmark prospect"
                onClick={() => setSaved((p) => ({ ...p, [active.id]: !p[active.id] }))}
                className={`grid size-7 cursor-pointer place-items-center rounded border transition-colors ${
                  saved[active.id] ? "border-[#c7d7fe] bg-[#eff4ff] text-[#1d4ed8]" : "border-[#e5e7eb] text-[#6b7280] hover:bg-[#f7f7f8]"
                }`}
              >
                <Bookmark className="size-3.5" fill={saved[active.id] ? "currentColor" : "none"} />
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 rounded border border-[#e5e7eb] bg-[#f7f7f8] px-2 py-0.5 text-[11px] text-[#4b5563]">
                <Mail className="size-3 text-[#6b7280]" /> {active.email}
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-[#e5e7eb] bg-[#f7f7f8] px-2 py-0.5 text-[11px] text-[#4b5563]">
                <Phone className="size-3 text-[#6b7280]" /> {active.phone}
              </span>
            </div>

            <div className="mt-2.5 inline-flex rounded-md bg-[#eff0f3] p-0.5">
              {(["brief", "script"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setInspectorTab(k)}
                  className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                    inspectorTab === k ? "bg-white text-[#111318] shadow-xs" : "text-[#6b7280]"
                  }`}
                >
                  {k === "script" ? "Call script" : "Brief"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 space-y-3 px-4 py-3.5 text-[12px] leading-relaxed text-[#4b5563]">
            {inspectorTab === "brief" ? (
              <>
                <div className="rounded-lg border border-[#e5e7eb] bg-[#f7f7f8] p-3">
                  <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.08em] text-[#6b7280]">Recent signal</p>
                  <p className="mt-1 font-medium text-[#111318]">{active.signalHeadline}</p>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-[#6b7280]">
                    <span>{active.signalKind} · {active.signalDate}</span>
                    <span className="inline-flex items-center gap-0.5 text-[#1d4ed8]">
                      {active.signalSource} <ExternalLink className="size-2.5" />
                    </span>
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.08em] text-[#6b7280]">Why now</p>
                  <p className="mt-1">{active.whyNow}</p>
                </div>
                <div>
                  <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.08em] text-[#6b7280]">Why this prospect</p>
                  <p className="mt-1">{active.whyFit}</p>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1400);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#e5e7eb] bg-[#f7f7f8] px-2 py-0.5 text-[11px] font-medium text-[#4b5563] hover:text-[#111318]"
                  >
                    {copied ? <Check className="size-3 text-[#047857]" /> : <Copy className="size-3" />}
                    {copied ? "Copied" : "Copy script"}
                  </button>
                </div>
                <div>
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#6b7280]">Opener</p>
                  <p className="mt-1 text-[#111318]">{active.opener}</p>
                </div>
                <div>
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#6b7280]">Reason for calling</p>
                  <p className="mt-1">{active.reason}</p>
                </div>
                <div>
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#6b7280]">If &ldquo;send me an email&rdquo;</p>
                  <p className="mt-1">{active.emailReply}</p>
                </div>
              </>
            )}
          </div>

          <div className="border-t border-[#e5e7eb] bg-[#f9fafb] px-4 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#6b7280]">Log outcome</p>
              {outcomes[active.id] && (
                <span className="text-[11px] font-medium text-[#047857]">Saved · {outcomes[active.id]}</span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {["Connected", "No answer", "+3d follow-up", "Meeting booked"].map((label) => {
                const selected = outcomes[active.id] === label;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => logOutcome(label)}
                    className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                      selected
                        ? label === "Meeting booked"
                          ? "border-[#047857] bg-[#047857] text-white"
                          : "border-[#111318] bg-[#111318] text-white"
                        : "border-[#e5e7eb] bg-white text-[#4b5563] hover:border-[#d1d5db] hover:text-[#111318]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
