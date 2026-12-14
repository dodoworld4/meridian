"use client";

import Link from "next/link";
import { ArrowDown, ArrowUpRight, FileSearch, Mail, Target } from "lucide-react";
import ResearchPreview from "@/components/meridian/auth/research-preview";
import { SotyNav } from "./soty/soty-nav";
import { MeridianLogo } from "./logo";
import { researchNavigation } from "@/lib/research-navigation";
import { Reveal, ScrollProgress } from "./soty/soty-fx";
import { DashboardPreview } from "./dashboard-preview";
import LiveResultPanel from "./live-result-panel";
import { HeroParticles } from "./hero-particles";
import styles from "./product-experience.module.css";
import { ManagedResearch } from "./managed-research";
import { SotyPricing, SotyFaq } from "./soty/soty-close";

const buyerExamples = [
  { label: "Sales onboarding", brief: "I sell sales onboarding software to VPs of Sales at B2B SaaS companies that are hiring account executives." },
  { label: "Finance operations", brief: "I sell financial reporting automation to CFOs at large US software companies expanding their cloud operations." },
  { label: "Recruiting", brief: "I sell technical recruiting services to engineering leaders at US cybersecurity companies with open engineering roles." },
];

export default function LandingPage({ onNavigate, signedIn }: {
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
}) {
  return (
    <div id="top" className="soty meridian-short-home meridian-editorial-home meridian-product-home min-h-screen">
      <ScrollProgress />
      <SotyNav onNavigate={onNavigate} />
      <main>
        <section className={styles.hero} aria-label="Find and research prospects">
          <HeroParticles />
          <div className={`meridian-short-frame ${styles.heroFrame}`}>
            <ResearchPreview examples={buyerExamples} signedIn={signedIn} onContinue={() => onNavigate(signedIn ? "app" : "signup")}
              previewLayout={({ form, result, busy, error, action }) => (
                <div className={styles.heroGrid}>
                  <div id="hero-live-search" className={styles.copy}>
                    <h1>Find the right person.<br /> <span>Know why to reach out.</span></h1>
                    <p className="mt-4 max-w-md text-lg leading-relaxed text-inkmuted">Describe what you sell. Meridian finds a prospect and shows the public evidence behind the match.</p>
                    {form}
                    <a href="#product-walkthrough" className={styles.jump} onClick={(event) => {
                      event.preventDefault();
                      const walkthrough = document.getElementById("product-walkthrough");
                      walkthrough?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
                      walkthrough?.focus({ preventScroll: true });
                    }}><ArrowDown size={16} aria-hidden /> See the full workflow</a>
                  </div>
                  <div className={styles.stage}>
                    <div className={styles.orbits} aria-hidden />
                    <div className={styles.window}>
                      <LiveResultPanel result={result} busy={busy} error={error} action={action} />
                    </div>
                  </div>
                </div>
              )} />
          </div>
        </section>
        <section id="product-walkthrough" tabIndex={-1} className={styles.walkthrough} aria-labelledby="product-walkthrough-title">
          <div className="meridian-short-frame">
            <Reveal>
              <h2 id="product-walkthrough-title" className={styles.sectionTitle}>From prospect to first email</h2>
              <p className="mt-3 max-w-2xl text-inkmuted">See how Meridian carries the evidence from a prospect’s brief into a campaign and a draft you can review.</p>
            </Reveal>
            <DashboardPreview onOpen={() => onNavigate("app")} />
          </div>
        </section>
        <section className="meridian-short-frame meridian-editorial-features py-10" aria-label="What you can do in Meridian">
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { icon: FileSearch, title: "Find the right people", text: "Start with a buyer brief and see the public sources behind each match.", href: "/research/product" },
              { icon: Target, title: "Build your campaign", text: "Keep the people, evidence, and targeting brief together.", href: "/research/method" },
              { icon: Mail, title: "Draft with context", text: "Use a prospect’s research to write a first email worth reviewing.", href: "/research/product" },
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
        <div className="meridian-short-frame grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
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
          <nav aria-label="Legal" className="flex flex-col items-start gap-3 text-sm">
            <h2 className="font-semibold">Legal</h2>
            <Link href="/privacy" className="meridian-short-link">Privacy Policy</Link>
            <Link href="/terms" className="meridian-short-link">Terms of Service</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
