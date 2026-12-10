"use client";

import Link from "next/link";
import { ArrowDown, ArrowUpRight, FileSearch, Mail, Target } from "lucide-react";
import ResearchPreview from "@/components/meridian/auth/research-preview";
import { SotyNav } from "./soty/soty-nav";
import { MeridianLogo } from "./logo";
import { researchNavigation } from "@/lib/research-navigation";
import { Reveal, ScrollProgress } from "./soty/soty-fx";
import { DashboardPreview } from "./dashboard-preview";
import { HeroParticles } from "./hero-particles";
import { FlowBand } from "./soty/soty-bands";
import { ManagedResearch } from "./managed-research";
import { SotyPricing, SotyFaq } from "./soty/soty-close";

export default function LandingPage({ onNavigate, signedIn }: {
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
}) {
  return (
    <div id="top" className="soty meridian-public meridian-short-home min-h-screen">
      <ScrollProgress />
      <SotyNav onNavigate={onNavigate} />
      <main>
        <section className="meridian-short-hero meridian-research-hero relative isolate">
          <HeroParticles />
          <div className="meridian-short-frame relative z-10">
            <div className="meridian-reference-intro">
              <div className="meridian-short-copy">
                <h1>Find the right people.<br /><em>Know why they fit.</em></h1>
                <p className="mt-5 max-w-lg text-base leading-relaxed text-inkmuted sm:text-lg">Meridian finds named B2B prospects, brings the evidence into your campaign, and helps you draft the first email.</p>
                <a href="#workspace-preview" onClick={(event) => {
                  const preview = document.getElementById("workspace-preview");
                  if (!preview) return;
                  event.preventDefault();
                  preview.focus({ preventScroll: true });
                  preview.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
                }} className="meridian-show-workflow mt-6">See the workflow <ArrowDown size={15} aria-hidden /></a>
              </div>
              <div id="hero-live-search" className="meridian-hero-search meridian-search-console">
                <ResearchPreview embedded signedIn={signedIn} onContinue={() => onNavigate(signedIn ? "app" : "signup")} />
              </div>
            </div>
            <div id="workspace-preview" tabIndex={-1} className="scroll-mt-24"><DashboardPreview onOpen={() => onNavigate("app")} /></div>
          </div>
        </section>
        <FlowBand />
        <section className="meridian-short-frame py-14 sm:py-20" aria-labelledby="workspace-capabilities">
          <Reveal><h2 id="workspace-capabilities" className="soty-display max-w-xl text-4xl sm:text-5xl">From a buyer brief to a first email</h2></Reveal>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              { icon: FileSearch, title: "Research named prospects", text: "Review the public source behind each suggested match.", href: "/research/product" },
              { icon: Target, title: "Build your campaign", text: "Keep your brief, people, and evidence together as your list grows.", href: "/research/method" },
              { icon: Mail, title: "Write with context", text: "Start from the research and review the draft before sending.", href: "/#/app/campaigns" },
            ].map(({ icon: Icon, title, text, href }, index) => (
              <Reveal key={title} delay={index * 75} className="h-full">
                <Link href={href} className="meridian-feature-card">
                  <Icon size={21} className="text-gold" aria-hidden />
                  <h3 className="mt-5 text-lg font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-inkmuted">{text}</p>
                  <ArrowUpRight size={17} className="meridian-feature-arrow" aria-hidden />
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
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
