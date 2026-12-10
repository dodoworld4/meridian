"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, LayoutDashboard, Mail, Pause, Play, RotateCcw, Target, Users } from "lucide-react";
import { WorkspaceMetrics } from "../app/workspace-metrics";
import { MeridianLogo } from "./logo";

const stages = [
  { id: "overview", title: "Overview", icon: LayoutDashboard },
  { id: "prospects", title: "Find a prospect", icon: Users },
  { id: "campaign", title: "Build a campaign", icon: Target },
  { id: "email", title: "Draft an email", icon: Mail },
] as const;

const sampleProspects = [
  { name: "Avery Shah", role: "VP of Sales", company: "Example Studio", evidence: "The company lists three new sales roles on its careers page." },
  { name: "Morgan Lee", role: "Head of Revenue", company: "Sample Works", evidence: "The company announced a sales team expansion." },
];

export function DashboardPreview({ onOpen }: { onOpen: () => void }) {
  const [stage, setStage] = useState(0);
  const [playback, setPlayback] = useState<"auto" | "playing" | "paused">("auto");
  const [inView, setInView] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const preview = useRef<HTMLElement>(null);
  const view = stages[stage].id;
  const [selected, setSelected] = useState(0);
  const prospect = sampleProspects[selected];
  const next = stages[stage + 1];
  const playing = playback === "playing" || (playback === "auto" && !reducedMotion);

  useEffect(() => {
    const figure = preview.current;
    if (!figure) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.3 });
    observer.observe(figure);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    if (!playing || !inView || !next) return;
    const timer = window.setTimeout(() => setStage(stage + 1), 4500);
    return () => window.clearTimeout(timer);
  }, [inView, next, playing, stage]);

  function goToStep(index: number) {
    setPlayback("paused");
    setStage(index);
  }

  function togglePlayback() {
    if (!next) {
      setStage(0);
      setPlayback("playing");
    } else {
      setPlayback(playing ? "paused" : "playing");
    }
  }

  function tilt(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--preview-tilt-x", `${(0.5 - (event.clientY - box.top) / box.height) * 4}deg`);
    event.currentTarget.style.setProperty("--preview-tilt-y", `${((event.clientX - box.left) / box.width - 0.5) * 5}deg`);
  }

  return (
    <figure ref={preview} className="meridian-dashboard-stage mx-auto mt-7 max-w-[74rem]" aria-labelledby="dashboard-preview-caption">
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
            <nav aria-label="Dashboard preview" className="grid grid-cols-2 gap-1.5 border-b border-line bg-everbg p-3 sm:flex sm:flex-col sm:border-e sm:border-b-0">
              {stages.map(({ id, title, icon: Icon }, index) => (
                <button key={id} type="button" aria-current={view === id ? "step" : undefined} aria-pressed={view === id} onClick={() => goToStep(index)} className="meridian-preview-nav text-left">
                  <Icon size={15} className="shrink-0" aria-hidden /> {title}
                </button>
              ))}
            </nav>
            <div className="flex min-w-0 flex-col p-4 sm:p-6">
              <div key={view} className="meridian-demo-step flex-1">
              {view === "overview" ? (
                <>
                  <div className="workspace-banner rounded-xl border border-line p-4 sm:p-5">
                    <div className="workspace-rings" aria-hidden><i /><i /><i /></div>
                    <h2 className="font-serif text-3xl">Campaign overview</h2>
                    <p className="mt-1 text-sm text-inkmuted">Track your campaigns and pick up your prospect research.</p>
                  </div>
                  <WorkspaceMetrics stats={{ campaigns: 2, prospects: 24, researched: 18, hot: 5 }} />
                </>
              ) : view === "prospects" ? (
                <>
                  <h2 className="font-serif text-3xl">Prospects</h2>
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-line">
                      {sampleProspects.map((row, index) => (
                        <button key={row.name} type="button" aria-pressed={index === selected} onClick={() => { setPlayback("paused"); setSelected(index); }} className="meridian-preview-nav w-full text-left">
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
              ) : view === "campaign" ? (
                <>
                  <h2 className="font-serif text-3xl">Build a campaign</h2>
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <section className="rounded-xl border border-line bg-bg2 p-4">
                      <h3 className="font-semibold">Sales onboarding pilot</h3>
                      <p className="mt-1 text-sm text-inkmuted">Find sales leaders at companies expanding their teams.</p>
                    </section>
                    <section className="rounded-xl border border-line p-4">
                      <h3 className="text-xs font-semibold text-gold">Prospect in campaign</h3>
                      <p className="mt-2 font-semibold">{prospect.name}</p>
                      <p className="text-sm text-inkmuted">{prospect.role} · {prospect.company}</p>
                      <p className="mt-2 text-sm text-inkmuted">The source travels with the prospect.</p>
                    </section>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="font-serif text-3xl">Draft an email</h2>
                  <div className="mt-4 rounded-xl border border-line bg-bg2 p-4">
                    <p className="text-xs text-inkmuted">To {prospect.name} · {prospect.company}</p>
                    <p className="mt-2 font-semibold">Onboarding your next sales hires</p>
                    <p className="mt-2 text-sm leading-relaxed text-inkmuted">Hi {prospect.name.split(" ")[0]}, I saw that {prospect.company} is growing its sales team. How are you thinking about getting new hires ready for their first calls?</p>
                    <p className="mt-2 text-xs text-gold">Sample draft · Review before sending</p>
                  </div>
                </>
              )}
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs text-inkmuted">Step {stage + 1} of {stages.length}</span>
                  <button type="button" className="meridian-preview-nav border border-line" onClick={togglePlayback}>
                    {!next ? <RotateCcw size={14} aria-hidden /> : playing ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
                    {!next ? "Replay preview" : playing ? "Pause preview" : "Play preview"}
                  </button>
                </div>
                {next ? (
                  <button type="button" className="meridian-short-link text-sm" onClick={() => goToStep(stage + 1)}>{next.title} <ArrowRight size={15} aria-hidden /></button>
                ) : (
                  <a className="meridian-short-link text-sm" href="#hero-live-search" onClick={(event) => {
                    const brief = document.getElementById("preview-buyer-brief");
                    if (!brief) return;
                    event.preventDefault();
                    brief.focus({ preventScroll: true });
                    brief.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
                  }}>Try live prospect search <ArrowDown size={15} aria-hidden /></a>
                )}
              </div>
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
