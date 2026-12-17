"use client";

import { type ReactNode } from "react";
import { ArrowUpRight, Play } from "lucide-react";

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
      <div className="sky-stage" aria-hidden="true">
        <div className="sky-cloud sky-cloud-one" /><div className="sky-cloud sky-cloud-two" />
      </div>
      <div className="motion-intro">
        <p className="motion-kicker">AI prospect research</p>
        <h1 id="meridian-promise" className="soty-display">Know who to call.<br />And why.</h1>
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
