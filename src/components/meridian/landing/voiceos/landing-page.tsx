"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, FileSearch, Mail, Signal, Users } from "lucide-react";
import type { PlanTier } from "@/lib/entitlements";
import { navigateHash } from "@/lib/hash-nav";
import ResearchPreview from "@/components/meridian/auth/research-preview";
import LiveResultPanel from "../live-result-panel";
import Nav from "./nav";
import Hero from "./hero";
import { VosSiteFooter } from "./site-chrome";
import { MarketingStage } from "./marketing-stage";
import styles from "./marketing.module.css";

const workflow = [
  { title: "Source", icon: Users, headline: "Start with the right people.", copy: "Import your list or discover prospects using your campaign targeting. Connect Apollo or Lusha with your own API key when available.", href: "/products/lead-sourcing" },
  { title: "Research", icon: FileSearch, headline: "See the evidence behind each lead.", copy: "Run research on a prospect and review the fit, relevant signals and linked public sources in one brief.", href: "/products/prospect-research" },
  { title: "Prioritize", icon: Signal, headline: "Know where to focus next.", copy: "Use fit and buying signals to decide who to contact. Keep follow-ups and outcomes organized in Today.", href: "/products/signals-and-prioritization" },
  { title: "Draft", icon: Mail, headline: "Write the first message faster.", copy: "Draft an email for an individual researched prospect, review it alongside the evidence and save your edits.", href: "/products/email-drafting" },
] as const;

export default function VoiceosLanding({ signedIn, onNavigate }: {
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
  onSelectPlan?: (plan: PlanTier) => void;
}) {
  const [active, setActive] = useState(1);
  const step = workflow[active];
  return <div className="vos">
    <Nav signedIn={signedIn} onNavigate={onNavigate} />
    <main>
      <Hero signedIn={signedIn} onNavigate={onNavigate} />
      <section id="platform-workflow" className={styles.section}>
        <div className={styles.container}>
          <p className={styles.sectionKicker}>THE MERIDIAN PLATFORM</p>
          <h2 className={styles.sectionTitle}>One workflow from lead to first touch.</h2>
          <div className={styles.workflowTabs} role="group" aria-label="Explore the workflow">
            {workflow.map(({ title, icon: Icon }, i) => <button key={title} type="button" aria-pressed={active === i} onClick={() => setActive(i)}><Icon size={18} />{title}</button>)}
          </div>
          <div className={styles.workflowPanel}>
            <div className={styles.workflowCopy}><p className={styles.sectionKicker}>0{active + 1} / {step.title.toUpperCase()}</p><h3>{step.headline}</h3><p>{step.copy}</p><Link href={step.href} className={styles.textLink}>Explore {step.title.toLowerCase()} <ArrowUpRight size={16} /></Link></div>
            <MarketingStage key={active} initial={active} showControls={false} />
          </div>
        </div>
      </section>
      <section id="try-research" className={styles.searchSection}>
        <div className={styles.container}>
          <p className={styles.sectionKicker}>TRY MERIDIAN</p>
          <h2 className={styles.sectionTitle}>Search public sources for a prospect.</h2>
          <p className={styles.sectionDescription}>Describe your offer and ideal buyer to run a research preview.</p>
          <ResearchPreview signedIn={signedIn} onContinue={() => signedIn ? navigateHash("#/app/new") : onNavigate("signup")} previewLayout={({ form, result, busy, error, action }) => <div className={styles.searchLayout}>
            <div className={styles.searchForm}>{form}</div>
            <LiveResultPanel result={result} busy={busy} error={error} action={action} />
          </div>} />
        </div>
      </section>
      <section className={styles.solutionSection}>
        <div className={styles.container}>
          <p className={styles.sectionKicker}>FOR YOUR TEAM</p>
          <h2 className={styles.sectionTitle}>Explore Meridian by role.</h2>
          <div className={styles.solutionGrid}>
            <Link href="/solutions/outbound" className={styles.solutionCard}><Users size={25} /><h3>Outbound teams</h3><p>Research leads and prepare relevant first touches.</p><span>Explore outbound <ArrowRight size={16} /></span></Link>
            <Link href="/solutions/sales-leaders" className={styles.solutionCard}><Signal size={25} /><h3>Sales leaders</h3><p>Coordinate campaigns, assignments and follow-ups.</p><span>Explore sales teams <ArrowRight size={16} /></span></Link>
            <Link href="/research/managed" className={styles.solutionCard}><FileSearch size={25} /><h3>Managed research</h3><p>Request a manually reviewed prospect sample.</p><span>Request a sample <ArrowRight size={16} /></span></Link>
          </div>
        </div>
      </section>
      <section className={styles.finalBand}><div className={styles.container}><div><p className={styles.sectionKicker}>GET STARTED</p><h2>Bring your next campaign to Meridian.</h2></div><button type="button" className={styles.primary} onClick={() => onNavigate(signedIn ? "app" : "signup")}>{signedIn ? "Open workspace" : "Start free trial"} <ArrowRight size={18} /></button></div></section>
    </main>
    <VosSiteFooter />
  </div>;
}
