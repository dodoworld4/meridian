"use client";

import Link from "next/link";
import { ArrowUpRight, Fingerprint, Layers3, Link2, Search, Target } from "lucide-react";
import { type PointerEvent } from "react";
import { SotyNav } from "./soty/soty-nav";
import { MeridianLogo } from "./logo";
import { PLANS } from "@/lib/plans";

const steps = [
  { icon: Target, title: "Define your buyer", text: "Tell Meridian what you sell and who makes the buying decision." },
  { icon: Search, title: "Check the evidence", text: "Review named prospects, public sources, and why they might be a fit." },
  { icon: Link2, title: "Write the first message", text: "Use an observed fact to draft an email worth reviewing." },
];

function ProspectScene() {
  function tilt(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    event.currentTarget.style.setProperty("--scene-x", (-y * 14).toFixed(1) + "deg");
    event.currentTarget.style.setProperty("--scene-y", (x * 19).toFixed(1) + "deg");
  }
  function reset(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.style.removeProperty("--scene-x");
    event.currentTarget.style.removeProperty("--scene-y");
  }
  return (
    <div className="meridian-scene" onPointerMove={tilt} onPointerLeave={reset}>
      <div className="meridian-scene-orbit" aria-hidden="true"><i /><i /><i /></div>
      <figure className="meridian-scene-object">
        <div className="meridian-scene-plate" aria-hidden="true" />
        <div className="meridian-scene-front">
          <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 text-xs">
            <span className="flex items-center gap-2 font-medium"><Fingerprint size={15} aria-hidden="true" /> Prospect brief</span>
            <span className="text-[#c0aecf]">Illustrative</span>
          </figcaption>
          <div className="mt-4 flex items-center gap-3">
            <span className="meridian-scene-avatar" aria-hidden="true">AS</span>
            <div><p className="text-base font-semibold">Avery Shah</p><p className="text-xs text-[#d1c1da]">VP of Sales · Example Studio</p></div>
          </div>
          <div className="mt-4 border-l border-[#b485ff] pl-3">
            <p className="text-xs font-medium text-[#dfb8ff]">Public evidence · Careers page</p>
            <p className="mt-1 text-sm">The company lists three new sales openings.</p>
          </div>
          <div className="mt-3 border-l border-[#644579] pl-3">
            <p className="text-xs text-[#c8aedc]">Possible implication</p>
            <p className="mt-1 text-sm">The team may be rethinking how it ramps new hires.</p>
          </div>
        </div>
        <span className="meridian-scene-chip"><Layers3 size={15} aria-hidden="true" /> Evidence attached</span>
      </figure>
    </div>
  );
}

export default function LandingPage({ onNavigate }: {
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
}) {
  return (
    <div id="top" className="soty meridian-short-home min-h-screen">
      <SotyNav onNavigate={onNavigate} />
      <main>
        <section className="meridian-short-hero">
          <div className="meridian-short-frame grid items-center gap-5 lg:grid-cols-[1.03fr_0.97fr] lg:gap-10">
            <div className="meridian-short-copy">
              <h1>Find the person.<br /><em>Know why now.</em></h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#d0c2d9]">Find named B2B prospects, see the evidence behind the match, and draft the first message.</p>
              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
                <button type="button" onClick={() => onNavigate("login")} className="soty-btn-royal meridian-short-action">Try live research <ArrowUpRight size={16} aria-hidden="true" /></button>
                <button type="button" className="meridian-short-link text-sm" onClick={() => onNavigate("signup")}>Create an account</button>
              </div>
            </div>
            <ProspectScene />
          </div>
        </section>
        <section id="flow" aria-label="How Meridian works" className="meridian-short-frame grid gap-5 py-8 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }) => <article key={title} className="border-t border-white/15 pt-4">
            <Icon size={18} className="text-[#dfb8ff]" aria-hidden="true" />
            <h2 className="mt-3 text-base font-medium">{title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-[#cbbbd5]">{text}</p>
          </article>)}
        </section>
        <section id="managed-research" className="border-y border-white/10">
          <div className="meridian-short-frame flex flex-wrap items-center justify-between gap-4 py-5 text-sm">
            <Link href="/research/managed" className="meridian-short-link">Try three manually researched prospects <ArrowUpRight size={14} aria-hidden="true" /></Link>
            <Link href="/research/pricing" className="meridian-short-link">US${PLANS.pro.price}/month workspace plan <ArrowUpRight size={14} aria-hidden="true" /></Link>
          </div>
        </section>
      </main>
      <footer className="meridian-short-frame flex flex-wrap items-center justify-between gap-5 py-6">
        <MeridianLogo />
        <div className="flex flex-wrap gap-5 text-sm"><Link href="/research/faq" className="meridian-short-link">FAQ</Link><Link href="/connect/chatgpt" className="meridian-short-link">Connect ChatGPT</Link></div>
      </footer>
    </div>
  );
}
