"use client";

import Link from "next/link";
import { ArrowUpRight, FileSearch, Mail, Target } from "lucide-react";
import ResearchPreview from "@/components/meridian/auth/research-preview";
import { SotyNav } from "./soty/soty-nav";
import { MeridianLogo } from "./logo";
import { researchNavigation } from "@/lib/research-navigation";
import { Reveal, ScrollProgress } from "./soty/soty-fx";
import { DashboardPreview } from "./dashboard-preview";
import LiveResultPanel from "./live-result-panel";
import { FlowBand, CommandBand } from "./soty/soty-bands";
import { ManagedResearch } from "./managed-research";
import { SotyPricing, SotyFaq } from "./soty/soty-close";

export default function LandingPage({ onNavigate, signedIn }: {
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
}) {
  return (
    <div id="top" className="soty meridian-short-home meridian-editorial-home meridian-product-home min-h-screen">
      <ScrollProgress />
      <SotyNav onNavigate={onNavigate} />
      <main>
        <section className="meridian-product-hero" aria-label="Find and research prospects">
          <div className="meridian-short-frame">
            <ResearchPreview signedIn={signedIn} onContinue={() => onNavigate(signedIn ? "app" : "signup")}
              previewLayout={({ form, result, busy, error, action }) => (
                <div className="meridian-product-grid">
                  <div id="hero-live-search" className="meridian-product-copy">
                    <h1>Find the right person.<br /> <span>Know why to reach out.</span></h1>
                    <p className="mt-4 max-w-md text-lg leading-relaxed text-inkmuted">Describe what you sell. Meridian finds a prospect and shows the public evidence behind the match.</p>
                    {form}
                  </div>
                  <LiveResultPanel result={result} busy={busy} error={error} action={action} />
                </div>
              )} />
          </div>
        </section>
        <section className="meridian-short-frame meridian-product-walkthrough" aria-labelledby="product-walkthrough-title">
          <h2 id="product-walkthrough-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">From prospect to first email</h2>
          <DashboardPreview onOpen={() => onNavigate("app")} />
        </section>
        <section className="meridian-short-frame meridian-editorial-features py-10" aria-label="What you can do in Meridian">
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { icon: FileSearch, title: "Find the right people", text: "Start with a buyer brief and see the public sources behind each match.", href: "/research/product" },
              { icon: Target, title: "Build your campaign", text: "Keep the people, evidence, and targeting brief together.", href: "/research/method" },
              { icon: Mail, title: "Draft with context", text: "Use a prospect’s research to write a first email worth reviewing.", href: "/#/app/campaigns" },
            ].map(({ icon: Icon, title, text, href }, index) => (
              <Reveal key={title} delay={index * 55} className="h-full">
                <Link href={href} className="meridian-editorial-feature">
                  <Icon size={19} aria-hidden />
                  <div><h2 className="text-base font-semibold">{title}</h2><p className="mt-1 text-sm text-inkmuted">{text}</p></div>
                  <ArrowUpRight size={15} className="ml-auto shrink-0 text-inkfaint" aria-hidden />
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
        <FlowBand />
        <CommandBand />
        <Reveal><ManagedResearch /></Reveal>
        <Reveal><SotyPricing onNavigate={onNavigate} /></Reveal>
        <SotyFaq />
        <Reveal as="section" className="meridian-short-frame py-14 sm:py-20">
          <div className="meridian-cta-band">
            <p className="meridian-cta-eyebrow">Get started</p>
            <h2 className="soty-display mt-4 text-4xl sm:text-5xl">Start with one prospect.</h2>
            <p className="mt-3 max-w-xl text-inkmuted">Describe your buyer, review a public source, and bring your first search into your workspace.</p>
            <button type="button" onClick={() => onNavigate("signup")} className="soty-btn-royal meridian-short-action mt-6">Create a workspace <ArrowUpRight size={16} aria-hidden="true" /></button>
          </div>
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
