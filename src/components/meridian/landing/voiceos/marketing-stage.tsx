"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Check, ChevronDown, FileSearch, Layers3, Mail, Search, Signal, Users } from "lucide-react";
import { MeridianMark } from "../logo";
import styles from "./marketing.module.css";

const scenes = [
  { label: "Source", icon: Users, title: "Prospect list", subtitle: "Campaign / Prospects" },
  { label: "Research", icon: FileSearch, title: "Research brief", subtitle: "Prospects / Research" },
  { label: "Prioritize", icon: Signal, title: "Priority queue", subtitle: "Today / Prospects" },
  { label: "Draft", icon: Mail, title: "Email draft", subtitle: "Prospects / Outreach" },
] as const;

const leads = [
  { name: "Avery Shah", role: "VP of Sales", company: "Northstar Cloud", fit: 94, initials: "AS" },
  { name: "Morgan Lee", role: "Head of Revenue", company: "Harbor Systems", fit: 88, initials: "ML" },
  { name: "Jordan Kim", role: "Sales Director", company: "Fieldwork Labs", fit: 82, initials: "JK" },
];

function SceneContent({ scene }: { scene: number }) {
  if (scene === 0 || scene === 2) return (
    <div className={styles.stageContent}>
      <div className={styles.stageHeading}><div><small>{scene === 0 ? "CAMPAIGN LIST" : "TODAY'S WORK"}</small><h3>{scenes[scene].title}</h3></div><span className={styles.stagePill}>{scene === 0 ? "3 leads" : "Fit score"}</span></div>
      <div className={styles.leadRows}>{leads.map((lead, i) => <div className={styles.leadRow} key={lead.name}>
        <span className={styles.avatar}>{lead.initials}</span><div><strong>{lead.name}</strong><small>{lead.role} · {lead.company}</small></div><b>{scene === 0 ? String(i + 1).padStart(2, "0") : lead.fit}</b>
      </div>)}</div>
    </div>
  );
  if (scene === 3) return (
    <div className={styles.stageContent}>
      <div className={styles.stageHeading}><div><small>OUTREACH</small><h3>Email draft</h3></div><span className={styles.stagePill}>Draft</span></div>
      <div className={styles.stageCard}><small>TO</small><strong>Avery Shah · Northstar Cloud</strong></div>
      <div className={styles.stageCard}><small>SUBJECT</small><strong>Planning for your growing sales team</strong><p>Hi Avery, I noticed Northstar is hiring sales reps. How are you preparing to onboard the new team?</p></div>
    </div>
  );
  return (
    <div className={styles.stageContent}>
      <div className={styles.stageHeading}><div><small>PROSPECT BRIEF</small><h3>Research brief</h3></div><span className={styles.stagePill}>94 fit</span></div>
      <div className={styles.personCard}><span className={styles.avatar}>AS</span><div><strong>Avery Shah</strong><small>VP of Sales · Northstar Cloud</small></div></div>
      <div className={styles.stageCard}><span className={styles.signalLabel}><Signal size={13} /> Why now</span><p>Northstar is hiring sales reps in its new market.</p><span className={styles.sourceLabel}><Check size={12} /> Example source: Careers page</span></div>
      <div className={styles.stageCard}><span className={styles.signalLabel}><Mail size={13} /> Suggested opener</span><p>How are you preparing to onboard the new team?</p></div>
    </div>
  );
}

export function MarketingStage({ initial = 1, autoplay = false, showControls = true }: { initial?: number; autoplay?: boolean; showControls?: boolean }) {
  const [scene, setScene] = useState(initial);
  const [playing, setPlaying] = useState(autoplay);
  useEffect(() => {
    if (!playing) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    const timer = window.setInterval(() => setScene(s => (s + 1) % scenes.length), 4800);
    return () => window.clearInterval(timer);
  }, [playing]);
  return <div className={styles.stage}>
    <div className={styles.stageChrome}><div><MeridianMark size={19} /><strong>Meridian</strong><span>Workspace</span></div><span className={styles.chromeDots}>•••</span></div>
    <div className={styles.stageWindow}>
      <div className={styles.stageSidebar} aria-hidden="true"><span className={scene === 2 ? styles.sidebarActive : undefined}><Layers3 size={15} /> Today</span><span className={scene === 1 ? styles.sidebarActive : undefined}><Users size={15} /> Prospects</span><span className={scene === 0 ? styles.sidebarActive : undefined}><Search size={15} /> Campaigns</span><span className={scene === 3 ? styles.sidebarActive : undefined}><Mail size={15} /> Outreach</span></div>
      <div className={styles.stageMain}><div className={styles.stageCrumb}>{scenes[scene].subtitle} <ChevronDown size={12} /></div><div key={scene} className={styles.sceneEnter}><SceneContent scene={scene} /></div></div>
    </div>
    {showControls && <div className={styles.stageControls}>
      <div role="group" aria-label="Product preview steps">{scenes.map(({ label, icon: Icon }, i) => <button type="button" key={label} aria-pressed={scene === i} onClick={() => { setScene(i); setPlaying(false); }}><Icon size={14} />{label}</button>)}</div>
      {autoplay && <button className={styles.playControl} type="button" onClick={() => setPlaying(p => !p)} aria-label={playing ? "Pause preview" : "Play preview"}>{playing ? "Ⅱ" : <ArrowRight size={14} />}</button>}
    </div>}
    <p className={styles.stageCaption}>Illustrative workspace data</p>
  </div>;
}
