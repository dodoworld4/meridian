"use client";

import { ArrowUpRight, Bell, Bookmark, Building2, CheckCircle2, ChevronDown, CircleHelp, Command, FileSearch, Filter, LayoutDashboard, Search, Settings2, Signal, Sparkles, Target, Users, Zap } from "lucide-react";
import { Reveal } from "./soty-fx";

const rows = [
  { company: "Northstar Health", person: "Maya Chen", role: "VP of Revenue", score: 96, signal: "Hiring 4 sales reps", tag: "Hiring", color: "text-emerald-300 bg-emerald-300/10 border-emerald-300/20" },
  { company: "Vertex Systems", person: "Daniel Brooks", role: "Chief Technology Officer", score: 91, signal: "Salesforce migration", tag: "Tech change", color: "text-violet-200 bg-violet-300/10 border-violet-300/20" },
  { company: "Aperture Cloud", person: "Priya Shah", role: "Chief Revenue Officer", score: 87, signal: "Series B funding", tag: "Funding", color: "text-amber-200 bg-amber-300/10 border-amber-300/20" },
  { company: "Morrow Digital", person: "Alex Rivera", role: "VP, Business Development", score: 82, signal: "Expanding into Europe", tag: "Expansion", color: "text-sky-200 bg-sky-300/10 border-sky-300/20" },
];

export function SotyProductPreview() {
  return (
    <section id="inside-meridian" className="soty relative overflow-hidden border-y border-[var(--soty-line-d)] bg-[rgba(24,12,42,0.62)] py-24 text-[var(--soty-paper)] md:py-32">
      <div className="pointer-events-none absolute inset-0" aria-hidden style={{ background: "radial-gradient(55% 55% at 50% 0%, rgba(110,68,190,0.17), transparent 72%)" }} />
      <div className="relative z-10 mx-auto max-w-[1400px] px-5 md:px-10">
        <Reveal>
          <div className="mx-auto max-w-[760px] text-center">
            <p className="hud mb-7 flex items-center justify-center gap-4 text-[var(--soty-mut)]">
              <span className="inline-block h-px w-10 bg-[rgba(198,180,234,0.5)]" aria-hidden />
              INSIDE MERIDIAN
              <span className="inline-block h-px w-10 bg-[rgba(198,180,234,0.5)]" aria-hidden />
            </p>
            <h2 className="soty-display text-[clamp(36px,5vw,72px)] leading-[1.05]">
              Your next best call, <em className="text-[var(--soty-acid)]">already in focus.</em>
            </h2>
            <p className="soty-grotesk mx-auto mt-6 max-w-[610px] text-[15px] leading-relaxed text-[var(--soty-mut)] md:text-[17px]">
              A closer look at the workspace: ranked prospects, buying signals and the research behind every recommendation.
            </p>
          </div>
        </Reveal>

        <Reveal delay={100}>
          <div className="relative mx-auto mt-14 max-w-[1180px]">
            <div className="overflow-hidden rounded-[18px] border border-[rgba(198,180,234,0.22)] bg-[#100b19] shadow-[0_35px_100px_rgba(0,0,0,0.5)]">
              <div className="flex h-12 items-center justify-between border-b border-white/[0.08] bg-[#171020] px-4 md:px-6">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-[#f17b83]/80" />
                  <span className="size-2.5 rounded-full bg-[#e8c16d]/80" />
                  <span className="size-2.5 rounded-full bg-[#81c99a]/80" />
                  <span className="ml-4 hidden font-mono text-[10px] tracking-[0.2em] text-white/35 sm:inline">MERIDIAN / WORKSPACE</span>
                </div>
                <div className="flex items-center gap-3 text-white/45">
                  <Search className="size-3.5" />
                  <Bell className="size-3.5" />
                  <span className="grid size-6 place-items-center rounded-full bg-violet-300/15 text-[9px] text-violet-100">JD</span>
                </div>
              </div>

              <div className="grid min-h-[490px] md:grid-cols-[180px_1fr]">
                <aside className="hidden border-r border-white/[0.07] bg-[#130e1b] p-4 md:block">
                  <div className="mb-8 flex items-center gap-2 px-1">
                    <span className="grid size-7 place-items-center rounded-lg bg-violet-300/15 text-violet-200"><Command className="size-4" /></span>
                    <span className="font-serif text-[18px] tracking-wide text-white">meridian</span>
                  </div>
                  <p className="hud mb-3 px-2 text-[9px] text-white/30">WORKSPACE</p>
                  <div className="space-y-1 text-[11px]">
                    <div className="flex items-center gap-2 rounded-md bg-violet-300/10 px-2.5 py-2 text-violet-100"><LayoutDashboard className="size-3.5" /> Overview</div>
                    <div className="flex items-center gap-2 px-2.5 py-2 text-white/45"><Target className="size-3.5" /> Campaigns</div>
                    <div className="flex items-center gap-2 px-2.5 py-2 text-white/45"><Users className="size-3.5" /> Prospects</div>
                    <div className="flex items-center gap-2 px-2.5 py-2 text-white/45"><Signal className="size-3.5" /> Buying signals</div>
                    <div className="flex items-center gap-2 px-2.5 py-2 text-white/45"><Bookmark className="size-3.5" /> Watchlist</div>
                  </div>
                  <p className="hud mb-3 mt-8 px-2 text-[9px] text-white/30">PREFERENCES</p>
                  <div className="space-y-1 text-[11px] text-white/40">
                    <div className="flex items-center gap-2 px-2.5 py-2"><Settings2 className="size-3.5" /> Settings</div>
                    <div className="flex items-center gap-2 px-2.5 py-2"><CircleHelp className="size-3.5" /> Help center</div>
                  </div>
                  <div className="mt-12 rounded-lg border border-white/[0.07] bg-white/[0.025] p-3">
                    <p className="text-[10px] font-medium text-white/75">Your weekly focus</p>
                    <p className="mt-1 text-[9px] leading-relaxed text-white/35">Prioritize high-fit accounts with verified buying signals.</p>
                  </div>
                </aside>

                <div className="min-w-0 p-4 md:p-7">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="hud text-[9px] tracking-[0.16em] text-violet-200/70">MONDAY, 03 DECEMBER</p>
                      <h3 className="mt-2 font-serif text-[25px] text-white md:text-[30px]">Good morning, Jordan.</h3>
                      <p className="mt-1 text-[11px] text-white/40">Here are the accounts worth your attention.</p>
                    </div>
                    <div className="flex items-center gap-2 rounded-md border border-white/10 px-3 py-2 text-[10px] text-white/60">
                      <span className="size-1.5 rounded-full bg-emerald-300" /> SDR Growth Campaign <ChevronDown className="size-3" />
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {[
                      { label: "RESEARCHED", value: "128", note: "accounts reviewed", icon: FileSearch },
                      { label: "HIGH PRIORITY", value: "24", note: "ready for outreach", icon: Zap },
                      { label: "BUYING SIGNALS", value: "36", note: "evidence found", icon: Signal },
                      { label: "WATCHLIST", value: "12", note: "accounts to follow", icon: Bookmark },
                    ].map((stat) => (
                      <div key={stat.label} className="rounded-lg border border-white/[0.08] bg-white/[0.025] p-3 md:p-4">
                        <div className="flex items-center justify-between text-white/35"><span className="hud text-[8px] tracking-[0.12em]">{stat.label}</span><stat.icon className="size-3.5" /></div>
                        <p className="mt-3 font-serif text-[27px] text-white md:text-[32px]">{stat.value}</p>
                        <p className="mt-0.5 text-[9px] text-white/35">{stat.note}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 overflow-hidden rounded-lg border border-white/[0.08]">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3">
                      <div>
                        <h4 className="text-[12px] font-medium text-white">Your priority call list</h4>
                        <p className="mt-0.5 text-[9px] text-white/35">Ranked by ICP fit, buying signals and timing</p>
                      </div>
                      <div className="flex items-center gap-2 text-[9px] text-white/45"><Filter className="size-3" /> Filter <ArrowUpRight className="size-3" /></div>
                    </div>
                    <div className="hidden grid-cols-[1.15fr_1fr_1.1fr_72px] gap-3 border-b border-white/[0.06] px-4 py-2 text-[8px] tracking-[0.12em] text-white/30 sm:grid">
                      <span>ACCOUNT / CONTACT</span><span>BUYING SIGNAL</span><span>TRIGGER</span><span className="text-right">FIT SCORE</span>
                    </div>
                    <div className="divide-y divide-white/[0.06]">
                      {rows.map((row) => (
                        <div key={row.company} className="grid gap-2 px-4 py-3 sm:grid-cols-[1.15fr_1fr_1.1fr_72px] sm:items-center sm:gap-3">
                          <div className="flex items-center gap-2.5">
                            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-violet-300/10 text-violet-100"><Building2 className="size-3.5" /></span>
                            <div className="min-w-0"><p className="truncate text-[10px] font-medium text-white/85">{row.company}</p><p className="truncate text-[9px] text-white/35">{row.person} · {row.role}</p></div>
                          </div>
                          <p className="text-[10px] text-white/60">{row.signal}</p>
                          <span className={`w-fit rounded-full border px-2 py-1 text-[8px] ${row.color}`}>{row.tag}</span>
                          <div className="flex items-center gap-2 sm:justify-end"><span className="font-mono text-[12px] text-white">{row.score}</span><span className="text-[8px] text-white/30">/100</span></div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="mt-4 flex items-center gap-2 text-[9px] text-white/35"><CheckCircle2 className="size-3 text-emerald-300/80" /> Research-backed recommendations, with source links in each prospect brief.</div>
                </div>
              </div>
            </div>

            <div className="absolute -bottom-9 right-4 hidden w-[330px] rounded-xl border border-[rgba(198,180,234,0.28)] bg-[#1a1225] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.55)] lg:block">
              <div className="flex items-center justify-between"><span className="hud text-[9px] tracking-[0.12em] text-violet-200">WHY NOW</span><Sparkles className="size-4 text-violet-200" /></div>
              <p className="mt-3 text-[12px] leading-relaxed text-white/80">Northstar Health is expanding its sales team. The new hiring activity may indicate pressure to improve pipeline generation and sales operations.</p>
              <div className="mt-3 flex items-center justify-between border-t border-white/[0.08] pt-3"><span className="text-[9px] text-white/35">Evidence-backed insight</span><span className="flex items-center gap-1 text-[9px] text-violet-200">View research <ArrowUpRight className="size-3" /></span></div>
            </div>
          </div>
          <p className="mt-12 text-center font-mono text-[9px] uppercase tracking-[0.14em] text-[var(--soty-mut)]">Illustrative product preview · Sample account data</p>
        </Reveal>
      </div>
    </section>
  );
}
