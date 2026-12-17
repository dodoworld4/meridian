"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, ChevronRight, LayoutDashboard, Mail, Pause, Play, RotateCcw, Target, Users, BookOpen, PencilLine } from "lucide-react";
import { WorkspaceMetrics } from "../app/workspace-metrics";
import { WeeklyActivity } from "../app/weekly-activity";
import { ScoreRing } from "../app/ui-bits";
import { MeridianLogo } from "./logo";

const stages = [
  { title: "Overview", icon: LayoutDashboard, heading: "Campaign overview", action: "Find a prospect" },
  { title: "Prospects", icon: Users, heading: "Prospect research", action: "Build a campaign" },
  { title: "Campaigns", icon: Target, heading: "Sales onboarding", action: "Draft an email" },
  { title: "Email drafts", icon: Mail, heading: "Your first email", action: "Try live search" },
];

const sample = [
  { name: "Avery Shah", initials: "AS", role: "VP of Sales", company: "Northline", score: 94, source: "Careers page", signal: "Northline lists three open account executive roles.", question: "How are you getting new reps ready for their first customer calls?" },
  { name: "Morgan Lee", initials: "ML", role: "Head of Revenue", company: "Fieldwork", score: 91, source: "Company newsroom", signal: "Fieldwork announced a new sales team in London.", question: "How will you share your best sales calls with the new London team?" },
  { name: "Elena Park", initials: "EP", role: "Sales Director", company: "Daymark", score: 87, source: "Hiring announcement", signal: "Daymark is hiring its first sales enablement manager.", question: "What would you like your first enablement hire to change about onboarding?" },
];
const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, i) => ({day, count: [1, 4, 2, 5, 3, 3, 6][i]}));
const interval = 6500;

export function DashboardPreview({ onOpen, signedIn = false }: { onOpen?: () => void; signedIn?: boolean }) {
  const router = useRouter();
  const [stage, setStage] = useState(0);
  const [selected, setSelected] = useState(0);
  const [drafts, setDrafts] = useState(() => sample.map(p =>
    `Hi ${p.name.split(" ")[0]},\n\nI saw that ${p.signal}\n\n${p.question}`));
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(false);
  const frame = useRef<HTMLElement>(null);
  const person = sample[selected];
  const current = stages[stage];
  const finished = stage === stages.length - 1;

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const preference = () => setPlaying(!media.matches);
    preference();
    media.addEventListener("change", preference);
    let intersecting = false;
    const update = () => setVisible(intersecting && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      intersecting = entry.intersectionRatio >= .34;
      update();
    }, { threshold: [0, .34] });
    observer.observe(frame.current!);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", preference);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  useEffect(() => {
    if (!playing || !visible || finished) return;
    const timer = window.setTimeout(() => setStage(stage + 1), interval);
    return () => window.clearTimeout(timer);
  }, [playing, visible, stage, finished]);

  function go(index: number) {
    setPlaying(false);
    setStage(index);
  }

  function choose(index: number) {
    setSelected(index);
    go(1);
  }

  function advance() {
    if (!finished) return go(stage + 1);
    const search = document.getElementById("hero-live-search");
    if (!search) return router.push("/#hero-live-search");
    search.querySelector("textarea")?.focus({ preventScroll: true });
    search.scrollIntoView({block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
  }

  const people = <div className="tour-people">
    {sample.map((row, index) => (
      <button key={row.name} type="button" aria-pressed={stage === 1 ? selected === index : undefined} onClick={() => choose(index)}>
        <span className="tour-avatar" aria-hidden>{row.initials}</span>
        <span className="flex-1"><strong>{row.name}</strong><small>{row.role} · {row.company}</small></span>
        <ScoreRing score={row.score} size={34} />
        <ChevronRight size={14} aria-hidden />
      </button>
    ))}
  </div>;

  return (
    <figure ref={frame} id="inside-meridian" tabIndex={-1} className="tour" aria-label="Interactive Meridian demo with sample data">
      <div className="tour-shell">
        <header>
          <MeridianLogo size={25} />
          <span className="tour-label">Sample workspace</span>
          <div className="tour-control">
            <div className="tour-meter" aria-hidden>
              {stages.map((item, i) => <span key={item.title} data-done={i < stage || finished}>
                {i === stage && playing && visible && !finished && <i style={{animationDuration: interval + "ms"}} />}
              </span>)}
            </div>
            <button type="button" onClick={() => {
              if (finished) setStage(0);
              setPlaying(finished || !playing);
            }} aria-label={finished ? "Replay demo" : playing ? "Pause demo" : "Play demo"}>
              {finished ? <RotateCcw size={15} /> : playing ? <Pause size={15} /> : <Play size={15} />}
              <span>{finished ? "Replay" : playing ? "Pause" : "Play"}</span>
            </button>
          </div>
        </header>
        <div className="tour-body">
          <nav aria-label="Demo steps">
            {stages.map(({ title, icon: Icon }, i) => (
              <button key={title} type="button" aria-current={i === stage ? "step" : undefined} onClick={() => go(i)}>
                <Icon size={17} aria-hidden />{title}
              </button>
            ))}
            <button className="tour-open" type="button" onClick={onOpen ?? (() => router.push("/#/signup"))}>
              {signedIn ? "Open workspace" : "Start free trial"} <ArrowUpRight size={16} />
            </button>
          </nav>
          <div className="tour-content" onFocusCapture={() => setPlaying(false)} onPointerDownCapture={() => setPlaying(false)}>
            <div className="tour-head">
              <h2 aria-live={playing ? "off" : "polite"}>{current.heading}</h2>
              <button type="button" onClick={advance}>{current.action}<ArrowRight size={15} /></button>
            </div>
            <div key={stage} className="tour-scene">
              {stage === 0 && <>
                <WorkspaceMetrics stats={{campaigns: 2, prospects: 24, researched: 18, hot: 5}} />
                <div className="tour-pair">
                  <WeeklyActivity days={days} />
                  <div className="tour-card"><h3>Top prospects</h3>{people}</div>
                </div>
              </>}
              {stage === 1 && <div className="tour-pair">
                <div className="tour-card"><h3>Select a prospect</h3>{people}</div>
                <div key={selected} className="tour-card workspace-enter">
                  <div className="flex items-center justify-between"><h3>{person.name}</h3><ScoreRing score={person.score} /></div>
                  <p>{person.role} at {person.company}</p>
                  <div className="tour-proof"><BookOpen size={16} />{person.source}</div>
                  <p>{person.signal}</p>
                  <small>Check the timing before you reach out.</small>
                </div>
              </div>}
              {stage === 2 && <div className="tour-pair">
                <div className="tour-card">
                  <h3>Target audience</h3>
                  <p>Sales leaders growing their teams who could use help training new hires.</p>
                  <div className="tour-proof"><Target size={16} />Selected prospect</div>
                  <button type="button" className="tour-person" onClick={() => go(1)}>
                    <span className="tour-avatar">{person.initials}</span>
                    <span className="flex-1"><strong>{person.name}</strong><small>{person.company}</small></span>
                    Change
                  </button>
                </div>
                <div className="tour-card">
                  <h3>Research brief</h3><p>{person.signal}</p>
                  <small>Source · {person.source}</small>
                  <div className="tour-proof"><PencilLine size={16} />Suggested opener</div>
                  <p>{person.question}</p>
                </div>
              </div>}
              {stage === 3 && <div className="tour-card tour-mail">
                <p>To <strong>{person.name} · {person.company}</strong></p>
                <h3>Onboarding new sales hires at {person.company}</h3>
                <textarea aria-label="Edit sample email" value={drafts[selected]} onChange={e => setDrafts(drafts.map((draft, i) => i === selected ? e.target.value : draft))} />
                <small>Try editing this sample. Changes stay in this demo and nothing is sent.</small>
              </div>}
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}
