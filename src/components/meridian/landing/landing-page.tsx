"use client";

import Link from "next/link";
import { ArrowUpRight, Fingerprint, Layers3 } from "lucide-react";
import { type PointerEvent } from "react";
import { SotyNav } from "./soty/soty-nav";
import { MeridianLogo } from "./logo";
import { researchNavigation } from "@/lib/research-navigation";
import { ScrollProgress } from "./soty/soty-fx";
import { SotyProductPreview } from "./soty/soty-product-preview";
import { FlowBand, CommandBand } from "./soty/soty-bands";
import { ManagedResearch } from "./managed-research";
import { SotyPricing, SotyFaq } from "./soty/soty-close";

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
      <ScrollProgress />
      <SotyNav onNavigate={onNavigate} />
      <main>
        <section className="meridian-short-hero">
          <div className="meridian-short-frame grid items-center gap-5 lg:grid-cols-[1.03fr_0.97fr] lg:gap-10">
            <div className="meridian-short-copy">
              <h1>Find the person.<br /><em>Know why now.</em></h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#d0c2d9]">Find named B2B prospects, see the evidence behind the match, and draft the first message.</p>
              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
                <button type="button" onClick={() => onNavigate("login")} className="soty-btn-royal meridian-short-action">Try live research <ArrowUpRight size={16} aria-hidden="true" /></button>
                <Link href="/research/product" className="meridian-short-link text-sm">Explore the product</Link>
              </div>
            </div>
            <ProspectScene />
          </div>
        </section>
        <SotyProductPreview />
        <FlowBand />
        <CommandBand />
        <ManagedResearch />
        <SotyPricing onNavigate={onNavigate} />
        <SotyFaq />
        <section className="meridian-short-frame border-t border-white/10 py-14 sm:py-20">
          <h2 className="soty-display text-4xl sm:text-5xl">Start with one prospect.</h2>
          <p className="mt-3 max-w-xl text-[#d0c2d9]">Describe your buyer, review a public source, and bring your first search into your workspace.</p>
          <button type="button" onClick={() => onNavigate("signup")} className="soty-btn-royal meridian-short-action mt-6">Create a workspace <ArrowUpRight size={16} aria-hidden="true" /></button>
        </section>
      </main>
      <footer className="border-t border-white/10">
        <div className="meridian-short-frame grid gap-8 py-10 sm:grid-cols-3">
          <div><MeridianLogo /><p className="mt-3 max-w-xs text-sm text-[#d0c2d9]">Prospect research, evidence, and outreach in one workspace.</p></div>
          <nav aria-label="Product pages" className="flex flex-col items-start gap-3 text-sm">
            <h2 className="font-semibold">Explore Meridian</h2>
            {researchNavigation.map(({ slug, label }) => <Link key={slug} href={"/research/" + slug} className="meridian-short-link">{label}</Link>)}
          </nav>
          <nav aria-label="Workspace links" className="flex flex-col items-start gap-3 text-sm">
            <h2 className="font-semibold">Workspace</h2>
            <button type="button" className="meridian-short-link" onClick={() => onNavigate("app")}>Open workspace</button>
            <button type="button" className="meridian-short-link" onClick={() => onNavigate("login")}>Log in</button>
            <Link href="/connect/chatgpt" className="meridian-short-link">Connect ChatGPT</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
