"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowUpRight, Building2, Check, FileSpreadsheet, Globe2, Mail, MousePointer2,
  Signal, Sparkles, Target, Users, Zap,
} from "lucide-react";

const scenes = [
  { number: "01", title: "Set your target", eyebrow: "CAMPAIGN BUILDER", copy: "Tell Meridian what you sell, who you want to reach and which buying signals matter.", label: "Campaign created", subtitle: "Start with your ideal customer. Define your market, your offer and the signals that matter." },
  { number: "02", title: "Bring in prospects", eyebrow: "PROSPECT IMPORT", copy: "Start with the contacts you already have. Bring your list in from a CSV or your sales tools.", label: "Prospects added", subtitle: "Import your prospect list. Meridian gets your accounts ready for deeper research." },
  { number: "03", title: "Uncover the context", eyebrow: "AI ACCOUNT RESEARCH", copy: "Meridian researches each account, surfaces relevant signals and keeps evidence close to every insight.", label: "Research complete", subtitle: "Company research brings hiring activity, expansion and relevant business changes into focus." },
  { number: "04", title: "Know who to call first", eyebrow: "PRIORITY RANKING", copy: "See fit scores, timing and the reason an account deserves your attention now.", label: "Priority list ready", subtitle: "See which accounts fit best, what changed and why now is the right time to reach out." },
  { number: "05", title: "Make the first move", eyebrow: "OUTREACH PREPARATION", copy: "Turn research into a relevant opener, a sharper pitch and a personalized first email.", label: "Outreach prepared", subtitle: "Turn those insights into a relevant opener and a first message worth responding to." },
];

export function MeridianExplainer() {
  const [active, setActive] = useState(0);
  const scene = scenes[active];

  useEffect(() => {
    const timer = window.setInterval(() => setActive((current) => (current + 1) % scenes.length), 6200);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section id="how-meridian-works" className="relative overflow-hidden border-y border-white/10 bg-[#0d0914] py-24 text-white md:py-32">
      <div className="pointer-events-none absolute inset-0" aria-hidden style={{ background: "radial-gradient(55% 60% at 75% 45%, rgba(113,75,178,.22), transparent 70%), radial-gradient(40% 45% at 8% 10%, rgba(90,52,130,.12), transparent 70%)" }} />
      <div className="relative mx-auto max-w-[1280px] px-5 md:px-10">
        <div className="mx-auto max-w-[760px] text-center">
          <p className="hud mb-6 flex items-center justify-center gap-4 text-[var(--soty-mut)]"><span className="h-px w-9 bg-violet-300/50" />THE MERIDIAN METHOD<span className="h-px w-9 bg-violet-300/50" /></p>
          <h2 className="soty-display text-[clamp(38px,5vw,72px)] leading-[1.04]">Less time searching.<br /><em className="text-[var(--soty-acid)]">More time selling.</em></h2>
          <p className="soty-grotesk mx-auto mt-6 max-w-[600px] text-[15px] leading-relaxed text-white/55 md:text-[17px]">See how Meridian turns a prospect list into a focused, research-backed plan for your next conversation.</p>
        </div>

        <div className="mt-14 grid gap-8 lg:grid-cols-[.78fr_1.22fr] lg:items-center lg:gap-14">
          <div className="space-y-5">
            <p className="font-mono text-[9px] tracking-[.18em] text-violet-200/60">A 30-SECOND LOOK INSIDE</p>
            <div className="space-y-3">
              {scenes.map((item, index) => (
                <div key={item.number} className={`flex items-center gap-4 border-b border-white/[0.07] pb-3 transition-opacity duration-500 ${active === index ? "opacity-100" : "opacity-35"}`}>
                  <span className={`font-mono text-[11px] ${active === index ? "text-violet-200" : "text-white/35"}`}>{item.number}</span>
                  <span className="text-[14px] text-white/85">{item.title}</span>
                  {active === index && <span className="ml-auto size-1.5 rounded-full bg-violet-300 shadow-[0_0_12px_rgba(196,181,253,.9)]" />}
                </div>
              ))}
            </div>
            <p className="max-w-[320px] text-[12px] leading-relaxed text-white/40">Watch the workflow unfold automatically. No demo controls or steps to click through.</p>
          </div>

          <div className="relative">
            <div className="absolute -inset-5 rounded-[28px] bg-violet-500/[0.08] blur-2xl" aria-hidden />
            <div className="relative overflow-hidden rounded-2xl border border-violet-200/20 bg-[#15101e] shadow-[0_35px_100px_rgba(0,0,0,.5)]">
              <div className="flex h-12 items-center justify-between border-b border-white/[0.08] bg-[#1b1426] px-4">
                <div className="flex items-center gap-2"><span className="size-2 rounded-full bg-rose-300/80" /><span className="size-2 rounded-full bg-amber-200/80" /><span className="size-2 rounded-full bg-emerald-300/80" /><span className="ml-3 font-mono text-[9px] tracking-[.18em] text-white/35">MERIDIAN / WORKSPACE</span></div>
                <span className="flex items-center gap-1.5 text-[9px] text-emerald-200/80"><span className="size-1.5 animate-pulse rounded-full bg-emerald-300" /> AUTO-PLAYING</span>
              </div>

              <div className="min-h-[370px] p-5 sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <div><p className="font-mono text-[9px] tracking-[.16em] text-violet-200/70">{scene.eyebrow}</p><h3 className="mt-2 font-serif text-[25px] text-white sm:text-[30px]">{scene.title}</h3></div>
                  <div className="grid size-10 place-items-center rounded-xl border border-violet-200/20 bg-violet-300/10 text-violet-100"><Sparkles className="size-5" /></div>
                </div>
                <p className="mt-3 max-w-[470px] text-[12px] leading-relaxed text-white/45">{scene.copy}</p>

                <div className="relative mt-7 min-h-[205px] overflow-hidden rounded-xl border border-white/[0.09] bg-[#100b18] p-4 sm:p-5">
                  {active === 0 && <CampaignScene />}
                  {active === 1 && <ImportScene />}
                  {active === 2 && <ResearchScene />}
                  {active === 3 && <RankingScene />}
                  {active === 4 && <OutreachScene />}
                  <div key={`cursor-${active}`} className="meridian-demo-cursor pointer-events-none absolute z-20" aria-hidden>
                    <MousePointer2 className="size-6 fill-violet-200 text-[#171022] drop-shadow-[0_3px_8px_rgba(0,0,0,.8)]" />
                    <span className="absolute -right-2 -top-2 size-5 rounded-full border border-violet-200/80 animate-ping" />
                    <span className="absolute left-5 top-5 whitespace-nowrap rounded-md bg-violet-200 px-2 py-1 text-[8px] font-semibold text-[#21132f] shadow-lg">Meridian</span>
                  </div>
                </div>

                <div className="mt-5 min-h-[78px] rounded-xl border border-violet-200/15 bg-violet-300/[0.06] p-4">
                  <div className="mb-2 flex items-center gap-2"><span className="size-1.5 rounded-full bg-violet-200" /><span className="font-mono text-[8px] tracking-[.18em] text-violet-100/65">MERIDIAN IN ACTION · {scene.number}/05</span></div>
                  <p key={active} className="meridian-subtitle text-[13px] leading-relaxed text-white/85 sm:text-[14px]">{scene.subtitle}</p>
                </div>
              </div>
              <div className="flex h-1.5 gap-0.5 bg-white/[0.06]">{scenes.map((item, index) => <div key={item.number} className={`flex-1 transition-colors duration-300 ${index <= active ? "bg-violet-300" : "bg-transparent"}`} />)}</div>
            </div>
            <div className="pointer-events-none absolute -right-5 -top-5 hidden rounded-xl border border-white/10 bg-[#21182d] px-4 py-3 shadow-xl sm:block"><p className="font-mono text-[8px] tracking-[.16em] text-white/35">BUILT FOR SDRs</p><p className="mt-1 text-[11px] text-white/80">Research with a reason.</p></div>
          </div>
        </div>
        <p className="mt-8 text-center font-mono text-[9px] uppercase tracking-[.14em] text-white/25">Autoplaying product story · Illustrative interface and sample account data</p>
      <style>{`@keyframes meridianCursorTour { 0% { left: 9%; top: 78%; opacity: 0; transform: scale(.85); } 12% { opacity: 1; } 38% { left: 42%; top: 28%; transform: scale(1); } 47% { left: 42%; top: 28%; transform: scale(.82); } 54% { left: 42%; top: 28%; transform: scale(1); } 82% { left: 82%; top: 62%; opacity: 1; } 100% { left: 88%; top: 78%; opacity: 0; } } @keyframes meridianSubtitleIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } } .meridian-demo-cursor { animation: meridianCursorTour 5.9s cubic-bezier(.45,0,.2,1) both; } .meridian-subtitle { animation: meridianSubtitleIn .55s ease-out both; } @media (prefers-reduced-motion: reduce) { .meridian-demo-cursor, .meridian-subtitle { animation: none; } }`}</style>
      </div>
    </section>
  );
}

function MiniLabel({ children }: { children: ReactNode }) {
  return <p className="mb-3 font-mono text-[8px] tracking-[.16em] text-white/35">{children}</p>;
}

function CampaignScene() {
  return <div className="grid gap-3 sm:grid-cols-[1fr_150px]"><div className="space-y-3"><div className="rounded-lg border border-white/10 bg-white/[0.03] p-3"><MiniLabel>WHAT ARE YOU SELLING?</MiniLabel><p className="text-[11px] text-white/80">Salesforce implementation services</p></div><div className="rounded-lg border border-violet-200/20 bg-violet-300/[0.06] p-3"><MiniLabel>IDEAL CUSTOMER PROFILE</MiniLabel><div className="flex flex-wrap gap-2">{["B2B SaaS","500–5,000 employees","North America"].map(x=><span key={x} className="rounded-full border border-violet-200/15 px-2.5 py-1 text-[9px] text-violet-100/80">{x}</span>)}</div></div></div><div className="flex flex-col justify-center rounded-lg border border-white/10 bg-white/[0.025] p-3"><Target className="mb-3 size-5 text-violet-200" /><p className="text-[10px] text-white/75">Campaign focus</p><p className="mt-1 text-[9px] leading-relaxed text-white/35">Find accounts with a reason to act now.</p><span className="mt-3 inline-flex items-center gap-1 text-[9px] text-emerald-200"><Check className="size-3" /> Ready</span></div></div>;
}
function ImportScene() {
  return <div className="grid gap-3 sm:grid-cols-[1fr_1fr]"><div className="rounded-lg border border-white/10 bg-white/[0.025] p-4"><MiniLabel>ADD YOUR PROSPECTS</MiniLabel><div className="flex items-center gap-3 rounded-lg border border-dashed border-violet-200/25 bg-violet-300/[0.04] p-4"><FileSpreadsheet className="size-6 text-emerald-200" /><div><p className="text-[10px] text-white/80">prospect-list.csv</p><p className="mt-1 text-[8px] text-white/35">CSV · 248 rows</p></div><Check className="ml-auto size-4 text-emerald-200" /></div><div className="mt-3 flex items-center gap-2 text-[9px] text-white/40"><Users className="size-3.5" /> Contacts ready to research</div></div><div className="flex flex-col justify-center gap-3"><div className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] p-3"><div className="grid size-8 place-items-center rounded-lg bg-sky-300/10 text-sky-200"><Globe2 className="size-4" /></div><div><p className="text-[10px] text-white/80">Apollo / Lusha</p><p className="text-[8px] text-white/35">Connect your source</p></div></div><div className="flex items-center gap-2 text-[9px] text-emerald-200"><Check className="size-3.5" /> Import complete</div></div></div>;
}
function ResearchScene() {
  return <div className="grid gap-3 sm:grid-cols-[1fr_150px]"><div className="space-y-2"><div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] p-3"><Building2 className="size-4 text-violet-200" /><div className="flex-1"><p className="text-[10px] text-white/80">Northstar Health</p><p className="text-[8px] text-white/35">Company research</p></div><span className="text-[8px] text-emerald-200">Complete</span></div><div className="grid grid-cols-2 gap-2"><div className="rounded-lg border border-white/10 p-3"><Signal className="mb-2 size-4 text-amber-200" /><p className="text-[9px] text-white/70">Hiring signal</p><p className="mt-1 text-[8px] text-white/35">4 sales roles open</p></div><div className="rounded-lg border border-white/10 p-3"><Globe2 className="mb-2 size-4 text-sky-200" /><p className="text-[9px] text-white/70">Market context</p><p className="mt-1 text-[8px] text-white/35">Expansion activity</p></div></div></div><div className="rounded-lg border border-violet-200/20 bg-violet-300/[0.06] p-3"><Sparkles className="mb-3 size-4 text-violet-200" /><MiniLabel>AI RESEARCH</MiniLabel><p className="text-[9px] leading-relaxed text-white/65">Relevant company context, signals and source-backed findings in one brief.</p><div className="mt-3 h-1 rounded-full bg-white/10"><div className="h-1 w-[82%] rounded-full bg-violet-300" /></div></div></div>;
}
function RankingScene() {
  const leads = [{name:"Northstar Health",score:96,signal:"Hiring growth"},{name:"Vertex Systems",score:91,signal:"Tech migration"},{name:"Aperture Cloud",score:87,signal:"New funding"}];
  return <div><MiniLabel>YOUR PRIORITY ACCOUNTS</MiniLabel><div className="space-y-2">{leads.map((lead,index)=><div key={lead.name} className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.025] p-3"><span className="font-mono text-[9px] text-white/30">0{index+1}</span><div className="min-w-0 flex-1"><p className="truncate text-[10px] text-white/80">{lead.name}</p><p className="mt-1 text-[8px] text-white/35">{lead.signal}</p></div><div className="w-20"><div className="flex justify-between text-[8px]"><span className="text-white/35">FIT</span><span className="text-violet-100">{lead.score}</span></div><div className="mt-1 h-1 rounded-full bg-white/10"><div className="h-1 rounded-full bg-violet-300" style={{width:`${lead.score}%`}} /></div></div></div>)}</div></div>;
}
function OutreachScene() {
  return <div className="grid gap-3 sm:grid-cols-[1fr_150px]"><div className="rounded-lg border border-white/10 bg-white/[0.025] p-4"><div className="flex items-center justify-between"><MiniLabel>PERSONALIZED EMAIL</MiniLabel><Mail className="size-4 text-violet-200" /></div><p className="text-[10px] text-white/75">A relevant reason to connect</p><div className="mt-3 space-y-2"><div className="h-1.5 w-[92%] rounded bg-white/10" /><div className="h-1.5 w-full rounded bg-white/10" /><div className="h-1.5 w-[78%] rounded bg-white/10" /><div className="h-1.5 w-[86%] rounded bg-white/10" /></div><p className="mt-4 text-[9px] text-violet-100/70">“Noticed your team is expanding…”</p></div><div className="flex flex-col justify-center rounded-lg border border-emerald-200/15 bg-emerald-200/[0.04] p-3"><Zap className="mb-3 size-5 text-emerald-200" /><p className="text-[10px] text-white/80">Ready for outreach</p><p className="mt-1 text-[8px] leading-relaxed text-white/35">A stronger first touch, grounded in research.</p><span className="mt-3 flex items-center gap-1 text-[9px] text-emerald-200"><ArrowUpRight className="size-3" /> Open draft</span></div></div>;
}
