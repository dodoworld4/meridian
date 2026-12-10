"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import ResearchPreview from "@/components/meridian/auth/research-preview";
import { SotyNav } from "./soty/soty-nav";
import { MeridianLogo } from "./logo";
import { researchNavigation } from "@/lib/research-navigation";
import { Reveal, ScrollProgress } from "./soty/soty-fx";
import { DashboardPreview } from "./dashboard-preview";
import { HeroParticles } from "./hero-particles";
import { FlowBand, CommandBand } from "./soty/soty-bands";
import { ManagedResearch } from "./managed-research";
import { SotyPricing, SotyFaq } from "./soty/soty-close";

export default function LandingPage({ onNavigate, signedIn }: {
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
}) {
  return (
    <div id="top" className="soty meridian-short-home min-h-screen">
      <ScrollProgress />
      <SotyNav onNavigate={onNavigate} />
      <main>
        <section className="meridian-short-hero meridian-research-hero relative isolate">
          <HeroParticles />
          <div className="meridian-short-frame relative z-10">
            <div className="meridian-short-copy mx-auto max-w-5xl text-center">
              <h1>Tell us who you sell to.<br /><em>Meet your next prospect.</em></h1>
              <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-inkmuted sm:text-lg">Meridian searches public sources for people who fit your offer and shows you the evidence behind the match.</p>
            </div>
            <div id="hero-live-search" className="meridian-hero-search mx-auto mt-4 max-w-xl">
              <ResearchPreview embedded signedIn={signedIn} onContinue={() => onNavigate(signedIn ? "app" : "signup")} />
            </div>
            <DashboardPreview onOpen={() => onNavigate("app")} />
          </div>
        </section>
        <FlowBand />
        <CommandBand />
        <Reveal><ManagedResearch /></Reveal>
        <Reveal><SotyPricing onNavigate={onNavigate} /></Reveal>
        <SotyFaq />
        <Reveal as="section" className="meridian-short-frame border-t border-line py-14 sm:py-20">
          <h2 className="soty-display text-4xl sm:text-5xl">Start with one prospect.</h2>
          <p className="mt-3 max-w-xl text-inkmuted">Describe your buyer, review a public source, and bring your first search into your workspace.</p>
          <button type="button" onClick={() => onNavigate("signup")} className="soty-btn-royal meridian-short-action mt-6">Create a workspace <ArrowUpRight size={16} aria-hidden="true" /></button>
        </Reveal>
      </main>
      <footer className="border-t border-line">
        <div className="meridian-short-frame grid gap-8 py-10 sm:grid-cols-3">
          <div><MeridianLogo /><p className="mt-3 max-w-xs text-sm text-inkmuted">Prospect research, evidence, and outreach in one workspace.</p></div>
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
