"use client";

import { useState, type PointerEvent } from "react";
import { ArrowUpRight, LayoutDashboard, Users } from "lucide-react";
import { WorkspaceMetrics } from "../app/workspace-metrics";
import { MeridianLogo } from "./logo";

const sampleProspects = [
  { name: "Avery Shah", role: "VP of Sales", company: "Example Studio", evidence: "The company lists three new sales roles on its careers page." },
  { name: "Morgan Lee", role: "Head of Revenue", company: "Sample Works", evidence: "The company announced a sales team expansion." },
];

export function DashboardPreview({ onOpen }: { onOpen: () => void }) {
  const [view, setView] = useState<"overview" | "prospects">("overview");
  const [selected, setSelected] = useState(0);
  const prospect = sampleProspects[selected];

  function tilt(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--preview-tilt-x", `${(0.5 - (event.clientY - box.top) / box.height) * 4}deg`);
    event.currentTarget.style.setProperty("--preview-tilt-y", `${((event.clientX - box.left) / box.width - 0.5) * 5}deg`);
  }

  return (
    <figure className="meridian-dashboard-stage mx-auto mt-7 max-w-[74rem]" aria-labelledby="dashboard-preview-caption">
      <div className="meridian-dashboard-depth" onPointerMove={tilt} onPointerLeave={({ currentTarget }) => {
        currentTarget.style.removeProperty("--preview-tilt-x");
        currentTarget.style.removeProperty("--preview-tilt-y");
      }}>
        <div className="meridian-dashboard-frame">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-6">
            <MeridianLogo size={23} />
            <span className="text-xs text-inkmuted">Sample workspace</span>
          </header>
          <div className="grid sm:grid-cols-[9rem_minmax(0,1fr)] md:grid-cols-[12rem_minmax(0,1fr)]">
            <nav aria-label="Dashboard preview" className="flex gap-2 border-b border-line bg-everbg p-3 sm:flex-col sm:border-e sm:border-b-0">
              <button type="button" aria-pressed={view === "overview"} onClick={() => setView("overview")} className="meridian-preview-nav"><LayoutDashboard size={15} aria-hidden /> Overview</button>
              <button type="button" aria-pressed={view === "prospects"} onClick={() => setView("prospects")} className="meridian-preview-nav"><Users size={15} aria-hidden /> Prospects</button>
            </nav>
            <div key={view} className="workspace-enter min-w-0 p-4 sm:p-6">
              {view === "overview" ? (
                <>
                  <div className="workspace-banner rounded-xl border border-line p-4 sm:p-5">
                    <div className="workspace-rings" aria-hidden><i /><i /><i /></div>
                    <h2 className="font-serif text-3xl">Campaign overview</h2>
                    <p className="mt-1 text-sm text-inkmuted">Track your campaigns and pick up your prospect research.</p>
                  </div>
                  <WorkspaceMetrics stats={{ campaigns: 2, prospects: 24, researched: 18, hot: 5 }} />
                  <button type="button" onClick={() => setView("prospects")} className="meridian-short-link mt-5 text-sm">Review sample prospects <ArrowUpRight size={14} aria-hidden /></button>
                </>
              ) : (
                <>
                  <h2 className="font-serif text-3xl">Prospects</h2>
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-line">
                      {sampleProspects.map((row, index) => (
                        <button key={row.name} type="button" aria-pressed={index === selected} onClick={() => setSelected(index)} className="meridian-preview-nav w-full text-left">
                          <span><strong>{row.name}</strong><span className="block text-xs text-inkmuted">{row.role} · {row.company}</span></span>
                        </button>
                      ))}
                    </div>
                    <div key={prospect.name} className="workspace-enter rounded-xl border border-line bg-bg2 p-4">
                      <p className="font-semibold">{prospect.name}</p>
                      <h3 className="mt-3 text-xs font-semibold text-gold">Sample evidence</h3>
                      <p className="mt-1 text-sm text-inkmuted">{prospect.evidence}</p>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      <figcaption id="dashboard-preview-caption" className="flex flex-wrap items-center justify-between gap-3 pt-4 text-xs text-inkmuted">
        Meridian dashboard preview · Sample data
        <button type="button" onClick={onOpen} className="meridian-short-link text-sm">Open workspace <ArrowUpRight size={14} aria-hidden /></button>
      </figcaption>
    </figure>
  );
}
