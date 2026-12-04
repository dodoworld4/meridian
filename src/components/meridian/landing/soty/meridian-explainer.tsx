"use client";

import { useEffect, useState } from "react";
import {
  ArrowUpRight, Building2, Check, ChevronRight, CircleDot, FileSpreadsheet,
  Globe2, Mail, MousePointer2, Search, Signal, Sparkles, Target, Users, Zap,
} from "lucide-react";

const scenes = [
  {
    eyebrow: "01 / DEFINE YOUR TARGET",
    title: "Tell Meridian who you want to win.",
    copy: "Set your offer, ideal customer and the buying signals that matter.",
    subtitle: "One campaign brief gives the research its direction.",
    action: "Campaign brief saved",
  },
  {
    eyebrow: "02 / ADD YOUR PROSPECTS",
    title: "Bring your list. Keep your workflow.",
    copy: "Import accounts and contacts from CSV, or bring in prospects from your sales sources.",
    subtitle: "Your existing prospect list becomes a research-ready workspace.",
    action: "248 prospects imported",
  },
  {
    eyebrow: "03 / FIND THE REASON TO REACH OUT",
    title: "Go beyond names and job titles.",
    copy: "AI research looks for company context, relevant changes and buying signals—with sources to check.",
    subtitle: "See what changed, where it came from and why it could matter.",
    action: "Research and evidence collected",
  },
  {
    eyebrow: "04 / KNOW YOUR NEXT MOVE",
    title: "Prioritize. Personalize. Start the conversation.",
    copy: "Compare fit, understand why-now signals and prepare a sharper first touch.",
    subtitle: "Meridian turns research into a clear next step for your sales team.",
    action: "Your next-best accounts are ready",
  },
];

export function MeridianExplainer() {
  const [active, setActive] = useState(0);
  const scene = scenes[active];

  useEffect(() => {
    const timer = window.setInterval(() => setActive((current) => (current + 1) % scenes.length), 4700);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section id="how-meridian-works" className="relative overflow-hidden border-y border-white/10 bg-[#090711] py-20 text-white md:py-28">
      <div className="pointer-events-none absolute inset-0" aria-hidden style={{ background: "radial-gradient(65% 75% at 72% 48%, rgba(113,75,178,.25), transparent 68%), radial-gradient(42% 55% at 8% 8%, rgba(90,52,130,.15), transparent 70%)" }} />
      <div className="pointer-events-none absolute inset-0 opacity-[.12]" aria-hidden style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.12) 1px, transparent 1px)", backgroundSize: "54px 54px", maskImage: "linear-gradient(to bottom, transparent, black 25%, black 75%, transparent)" }} />
      <div className="relative mx-auto max-w-[1320px] px-5 md:px-10">
        <div className="mb-12 flex flex-col gap-5 md:mb-14 md:flex-row md:items-end md:justify-between">
          <div className="max-w-[720px]">
            <p className="mb-5 flex items-center gap-3 font-mono text-[9px] tracking-[.24em] text-violet-200/65"><span className="h-px w-8 bg-violet-300/60" />MEET YOUR AI SALES RESEARCH WORKSPACE</p>
            <h2 className="soty-display text-[clamp(38px,5.3vw,76px)] leading-[.99]">From prospect list<br /><em className="text-[var(--soty-acid)]">to your next move.</em></h2>
          </div>
          <p className="max-w-[340px] pb-1 text-[13px] leading-relaxed text-white/50 md:text-[15px]">A quick 19-second look at how Meridian helps SDRs find the right accounts, understand why now and prepare better outreach.</p>
        </div>

        <div className="relative overflow-hidden rounded-[26px] border border-violet-100/15 bg-[#100c19] shadow-[0_40px_120px_rgba(0,0,0,.58)]">
          <div className="flex items-center justify-between border-b border-white/10 bg-[#171222] px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3"><div className="grid size-8 place-items-center rounded-lg bg-violet-300/15 text-violet-100"><Sparkles className="size-4" /></div><div><p className="text-[11px] font-semibold tracking-wide text-white/90">MERIDIAN</p><p className="font-mono text-[8px] tracking-[.15em] text-white/35">AI SALES INTELLIGENCE</p></div></div>
            <div className="flex items-center gap-2 rounded-full border border-emerald-200/20 bg-emerald-200/[0.06] px-3 py-1.5"><span className="size-1.5 animate-pulse rounded-full bg-emerald-300" /><span className="font-mono text-[8px] tracking-[.15em] text-emerald-100/80">PRODUCT FILM · AUTOPLAY</span></div>
          </div>

          <div className="grid lg:grid-cols-[.72fr_1.28fr]">
            <div className="flex flex-col justify-between border-b border-white/[0.08] p-6 sm:p-9 lg:border-b-0 lg:border-r">
              <div>
                <p className="font-mono text-[9px] tracking-[.2em] text-violet-200/60">{scene.eyebrow}</p>
                <h3 key={active} className="meridian-film-title mt-5 max-w-[430px] font-serif text-[clamp(29px,3.5vw,46px)] leading-[1.05] text-white">{scene.title}</h3>
                <p key={`copy-${active}`} className="meridian-film-copy mt-5 max-w-[390px] text-[13px] leading-[1.8] text-white/55 sm:text-[14px]">{scene.copy}</p>
              </div>
              <div className="mt-9">
                <div className="mb-3 flex items-center justify-between font-mono text-[8px] tracking-[.16em] text-white/35"><span>THE MERIDIAN WORKFLOW</span><span>0{active + 1} / 04</span></div>
                <div className="grid grid-cols-4 gap-2">
                  {scenes.map((item, index) => <div key={item.eyebrow} className="relative h-1.5 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${index < active ? "w-full bg-violet-300" : index === active ? "meridian-film-progress bg-violet-200" : "w-0"}`} /></div>)}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {["Research", "Prioritization", "Outreach"].map((tag) => <span key={tag} className="rounded-full border border-white/10 px-2.5 py-1 text-[9px] text-white/45">{tag}</span>)}
                </div>
              </div>
            </div>

            <div className="relative min-h-[360px] overflow-hidden p-4 sm:min-h-[440px] sm:p-7 lg:min-h-[510px]">
              <div className="pointer-events-none absolute inset-0" aria-hidden style={{ background: "radial-gradient(ellipse at 50% 48%, rgba(141,99,204,.13), transparent 66%)" }} />
              <div className="relative h-full min-h-[330px] overflow-hidden rounded-2xl border border-white/10 bg-[#0c0913] shadow-[0_20px_65px_rgba(0,0,0,.4)]">
                <div className="flex h-10 items-center justify-between border-b border-white/[0.08] bg-white/[0.025] px-4">
                  <div className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-rose-300/70" /><span className="size-1.5 rounded-full bg-amber-200/70" /><span className="size-1.5 rounded-full bg-emerald-300/70" /><span className="ml-2 text-[9px] text-white/40">Workspace / Campaign 01</span></div>
                  <span className="font-mono text-[8px] tracking-wider text-white/25">LIVE PREVIEW</span>
                </div>
                <div key={active} className="meridian-film-scene p-4 sm:p-6">
                  {active === 0 && <TargetVisual />}
                  {active === 1 && <ImportVisual />}
                  {active === 2 && <ResearchVisual />}
                  {active === 3 && <NextMoveVisual />}
                </div>
                <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex items-center gap-3 rounded-xl border border-violet-200/20 bg-[#1a1326]/95 p-3 shadow-2xl backdrop-blur sm:bottom-5 sm:left-6 sm:right-6 sm:p-4">
                  <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-violet-300/15 text-violet-100"><Sparkles className="size-4" /></div>
                  <div className="min-w-0 flex-1"><p className="font-mono text-[7px] tracking-[.17em] text-violet-200/60">MERIDIAN DOES THE HEAVY LIFTING</p><p className="mt-1 text-[10px] leading-relaxed text-white/85 sm:text-[11px]">{scene.subtitle}</p></div>
                  <Check className="size-4 shrink-0 text-emerald-200" />
                </div>
                <div key={`cursor-${active}`} className={`meridian-film-cursor meridian-film-cursor-${active} pointer-events-none absolute z-20`} aria-hidden><MousePointer2 className="size-7 fill-violet-100 text-[#120d1c] drop-shadow-[0_4px_10px_rgba(0,0,0,.9)]" /><span className="absolute -right-2 -top-2 size-5 rounded-full border border-violet-100/80" /><span className="absolute left-5 top-5 whitespace-nowrap rounded bg-violet-100 px-2 py-1 text-[8px] font-semibold text-[#21132f] shadow-xl">Meridian</span></div>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-white/[0.02] px-5 py-3 sm:px-8">
            <p className="text-[9px] text-white/35">Illustrative product walkthrough · Sample account data</p>
            <p className="flex items-center gap-2 font-mono text-[8px] tracking-[.15em] text-white/40"><CircleDot className="size-3 text-violet-200" /> FOUR STEPS · ONE CLEAR WORKFLOW</p>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes meridianFilmIn { from { opacity: 0; transform: translateY(15px) scale(.985); filter: blur(3px); } to { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); } }
        @keyframes meridianFilmProgress { from { width: 0; } to { width: 100%; } }
        @keyframes meridianCursorTarget { 0% { left: 8%; top: 78%; opacity: 0; } 18% { opacity: 1; } 42% { left: 58%; top: 35%; transform: scale(1); } 48% { left: 58%; top: 35%; transform: scale(.78); } 55% { left: 58%; top: 35%; transform: scale(1); } 90% { left: 84%; top: 65%; opacity: 1; } 100% { left: 88%; top: 78%; opacity: 0; } }
        @keyframes meridianCursorImport { 0% { left: 12%; top: 20%; opacity: 0; } 18% { opacity: 1; } 42% { left: 40%; top: 53%; } 49% { transform: scale(.8); } 57% { transform: scale(1); } 100% { left: 84%; top: 72%; opacity: 0; } }
        @keyframes meridianCursorResearch { 0% { left: 8%; top: 78%; opacity: 0; } 18% { opacity: 1; } 44% { left: 70%; top: 30%; } 51% { transform: scale(.8); } 59% { transform: scale(1); } 100% { left: 88%; top: 75%; opacity: 0; } }
        @keyframes meridianCursorNext { 0% { left: 12%; top: 70%; opacity: 0; } 18% { opacity: 1; } 44% { left: 74%; top: 40%; } 51% { transform: scale(.8); } 59% { transform: scale(1); } 100% { left: 88%; top: 78%; opacity: 0; } }
        .meridian-film-title, .meridian-film-copy, .meridian-film-scene { animation: meridianFilmIn .65s cubic-bezier(.2,.7,.2,1) both; }
        .meridian-film-progress { animation: meridianFilmProgress 4.7s linear both; }
        .meridian-film-cursor { animation-duration: 4.5s; animation-timing-function: cubic-bezier(.45,0,.2,1); animation-fill-mode: both; }
        .meridian-film-cursor-0 { animation-name: meridianCursorTarget; }
        .meridian-film-cursor-1 { animation-name: meridianCursorImport; }
        .meridian-film-cursor-2 { animation-name: meridianCursorResearch; }
        .meridian-film-cursor-3 { animation-name: meridianCursorNext; }
        @media (prefers-reduced-motion: reduce) { .meridian-film-title, .meridian-film-copy, .meridian-film-scene, .meridian-film-progress, .meridian-film-cursor { animation: none !important; } }
      `}</style>
    </section>
  );
}

function VisualHeading({ icon: Icon, label, detail }: { icon: typeof Target; label: string; detail: string }) {
  return <div className="mb-5 flex items-center gap-3"><div className="grid size-9 place-items-center rounded-xl border border-violet-200/20 bg-violet-300/10 text-violet-100"><Icon className="size-4" /></div><div><p className="text-[11px] font-medium text-white/85">{label}</p><p className="mt-1 text-[9px] text-white/35">{detail}</p></div></div>;
}
function Field({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-white/10 bg-white/[0.035] p-3"><p className="mb-2 font-mono text-[7px] tracking-[.15em] text-white/35">{label}</p><p className="text-[10px] text-white/80">{value}</p></div>;
}
function TargetVisual() {
  return <div className="max-w-[560px]"><VisualHeading icon={Target} label="New campaign" detail="Tell Meridian what a good prospect looks like" /><div className="grid gap-3 sm:grid-cols-2"><Field label="YOUR OFFER" value="Salesforce implementation" /><Field label="TARGET INDUSTRY" value="B2B software & technology" /><Field label="COMPANY SIZE" value="500–5,000 employees" /><Field label="REGION" value="United States & Canada" /></div><div className="mt-4 rounded-xl border border-violet-200/20 bg-violet-300/[0.07] p-3"><p className="font-mono text-[7px] tracking-[.15em] text-violet-100/60">BUYING SIGNALS TO WATCH</p><div className="mt-2 flex flex-wrap gap-2">{["Hiring", "Tech change", "Expansion", "Funding"].map(x => <span key={x} className="rounded-full border border-violet-100/15 bg-violet-100/[0.06] px-2.5 py-1 text-[8px] text-violet-50/80">{x}</span>)}</div></div></div>;
}
function ImportVisual() {
  return <div className="max-w-[560px]"><VisualHeading icon={FileSpreadsheet} label="Import your prospect list" detail="Start with the accounts your team already wants to reach" /><div className="rounded-xl border border-dashed border-violet-200/30 bg-violet-300/[0.05] p-5 sm:p-7"><div className="flex items-center gap-4"><div className="grid size-12 place-items-center rounded-xl bg-emerald-300/10 text-emerald-200"><FileSpreadsheet className="size-6" /></div><div><p className="text-[12px] font-medium text-white/85">north-america-prospects.csv</p><p className="mt-1 text-[9px] text-white/40">Company · Contact · Title · Website</p></div><span className="ml-auto rounded-full bg-emerald-300/10 px-2.5 py-1 text-[8px] text-emerald-200">IMPORTED</span></div><div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full w-full rounded-full bg-gradient-to-r from-violet-300 to-emerald-200" /></div><div className="mt-4 grid grid-cols-3 gap-3">{[{n:"248",l:"Prospects"},{n:"86",l:"Companies"},{n:"12",l:"Fields mapped"}].map(x=><div key={x.l} className="rounded-lg border border-white/10 bg-white/[0.03] p-3"><p className="text-[18px] font-semibold text-white">{x.n}</p><p className="mt-1 text-[8px] text-white/40">{x.l}</p></div>)}</div></div><p className="mt-3 flex items-center gap-2 text-[9px] text-white/45"><Users className="size-3.5 text-violet-200" /> Your list stays organized by campaign.</p></div>;
}
function ResearchVisual() {
  return <div className="max-w-[600px]"><VisualHeading icon={Search} label="Researching Northstar Health" detail="Company intelligence · Sources attached to findings" /><div className="grid gap-3 sm:grid-cols-[1fr_1fr]"><div className="space-y-2"><div className="rounded-lg border border-white/10 bg-white/[0.035] p-3"><div className="flex items-center gap-2"><Signal className="size-4 text-amber-200" /><p className="text-[10px] text-white/80">Hiring activity detected</p></div><p className="mt-2 text-[9px] leading-relaxed text-white/45">4 open sales operations roles suggest team investment.</p><p className="mt-2 text-[8px] text-sky-200/80">Source · Company careers page ↗</p></div><div className="rounded-lg border border-white/10 bg-white/[0.035] p-3"><div className="flex items-center gap-2"><Globe2 className="size-4 text-sky-200" /><p className="text-[10px] text-white/80">Expansion signal</p></div><p className="mt-2 text-[9px] leading-relaxed text-white/45">Recent regional expansion may create new operational needs.</p><p className="mt-2 text-[8px] text-sky-200/80">Source · Company newsroom ↗</p></div></div><div className="flex flex-col justify-center rounded-xl border border-violet-200/20 bg-violet-300/[0.07] p-4"><Sparkles className="mb-3 size-5 text-violet-100" /><p className="font-mono text-[8px] tracking-[.16em] text-violet-100/60">AI RESEARCH BRIEF</p><p className="mt-2 text-[11px] leading-relaxed text-white/80">Growing team + expansion activity could indicate a timely need for better systems.</p><div className="mt-4 flex items-center gap-2 text-[8px] text-emerald-200"><Check className="size-3" /> Evidence linked to findings</div></div></div></div>;
}
function NextMoveVisual() {
  const rows = [{name:"Northstar Health",score:"96",signal:"Hiring + expansion",tone:"text-emerald-200"},{name:"Vertex Systems",score:"91",signal:"CRM migration",tone:"text-violet-200"},{name:"Aperture Cloud",score:"87",signal:"New market entry",tone:"text-sky-200"}];
  return <div className="max-w-[620px]"><VisualHeading icon={Zap} label="Your priority accounts" detail="A ranked list with context—not just another contact database" /><div className="space-y-2">{rows.map((row,i)=><div key={row.name} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.035] p-3"><span className="font-mono text-[9px] text-white/30">0{i+1}</span><div className="min-w-0 flex-1"><p className="text-[10px] font-medium text-white/85">{row.name}</p><p className="mt-1 text-[8px] text-white/40">{row.signal}</p></div><div className="text-right"><p className={`text-[15px] font-semibold ${row.tone}`}>{row.score}<span className="ml-1 text-[8px] font-normal text-white/35">FIT</span></p></div><ChevronRight className="size-4 text-white/30" /></div>)}</div><div className="mt-3 grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-violet-200/20 bg-violet-300/[0.07] p-3"><p className="font-mono text-[7px] tracking-[.15em] text-violet-100/60">WHY NOW</p><p className="mt-2 text-[9px] leading-relaxed text-white/75">Hiring and expansion create a timely reason to connect.</p></div><div className="rounded-xl border border-emerald-200/15 bg-emerald-200/[0.04] p-3"><div className="flex items-center gap-2"><Mail className="size-3.5 text-emerald-200" /><p className="text-[9px] text-white/80">Outreach starter</p></div><p className="mt-2 text-[9px] leading-relaxed text-white/55">“Noticed your team is expanding—curious how you’re scaling…”</p><p className="mt-2 flex items-center gap-1 text-[8px] text-emerald-200"><ArrowUpRight className="size-3" /> Personalized draft</p></div></div></div>;
}
