"use client";

import { type ReactNode } from "react";
import { ArrowUpRight, Play } from "lucide-react";

function SignalLines() {
  return (
    <svg className="signal-lines" viewBox="0 0 1440 640" preserveAspectRatio="none" fill="none" aria-hidden>
      <defs>
        <linearGradient id="signal-ink">
          <stop stopColor="#b79cff" />
          <stop offset=".2" stopColor="#dbc2ff" />
          <stop offset=".39" stopColor="#ab7bfc" stopOpacity="0" />
          <stop offset=".6" stopColor="#ab7bfc" stopOpacity="0" />
          <stop offset=".8" stopColor="#edcdff" />
          <stop offset="1" stopColor="#bda4ff" />
        </linearGradient>
      </defs>
      <g stroke="url(#signal-ink)">
        {Array.from({ length: 38 }, (_, i) => {
          const d = `M-25 ${178 + i * 7.8} C175 ${192 + i * 1.2} 250 ${535 - i * 4} 635 536 S1080 ${545 - i * 10} 1465 ${136 + i * 9}`;
          return <g key={i}>
            <path d={d} strokeWidth=".75" opacity={0.16 + i * .005} />
            {i % 8 === 0 && <path className="signal-trail" d={d} pathLength="1" strokeWidth="2" strokeLinecap="round" style={{animationDelay: -i * .32 + "s"}} />}
          </g>;
        })}
      </g>
    </svg>
  );
}

function visit(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  const focus = id === "hero-live-search" ? target.querySelector("textarea") : target;
  focus?.focus({ preventScroll: true });
  target.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}

export function SotyHero({ children }: { children: ReactNode }) {
  return (
    <section className="motion-hero" aria-labelledby="meridian-promise">
      <SignalLines />
      <div className="motion-intro">
        <p className="motion-kicker">AI prospect research</p>
        <h1 id="meridian-promise" className="soty-display">Know who to call. <em>And why.</em></h1>
        <p className="motion-copy">Find the right buyers, check the sources behind each lead, and turn a real buying signal into a personal first email.</p>
        <div className="motion-choices">
          <button type="button" className="soty-btn-royal" onClick={() => visit("hero-live-search")}>
            Find 3 prospects free <ArrowUpRight size={18} aria-hidden />
          </button>
          <button type="button" onClick={() => visit("inside-meridian")}>
            <Play size={15} aria-hidden /> Explore the demo
          </button>
        </div>
      </div>
      {children}
    </section>
  );
}
