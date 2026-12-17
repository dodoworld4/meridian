"use client";

import { useEffect } from "react";
import ResearchPreview from "@/components/meridian/auth/research-preview";
import { ManagedResearch } from "./managed-research";
import LiveResultPanel from "./live-result-panel";
import { ScrollProgress } from "./soty/soty-fx";
import { DashboardPreview } from "./dashboard-preview";
import { ScrollSilk } from "./soty/soty-scroll-silk";
import { SotyNav } from "./soty/soty-nav";
import { SotyHero } from "./soty/soty-hero";
import { WorkflowExplorer } from "./workflow-explorer";
import { SotyFaq, SotyFooter, SotyPricing } from "./soty/soty-close";

const buyerExamples = [
  { label: "Sales onboarding", brief: "I sell sales onboarding software to VPs of Sales at B2B SaaS companies that are hiring account executives." },
  { label: "Finance operations", brief: "I sell financial reporting automation to CFOs at large US software companies expanding their cloud operations." },
  { label: "Recruiting", brief: "I sell technical recruiting services to engineering leaders at US cybersecurity companies with open engineering roles." },
];

export default function LandingPage({ onNavigate, signedIn }: {
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
}) {
  useEffect(() => {
    // The product page can link here before the client-rendered search form exists.
    const anchor = window.location.hash.slice(1);
    if (!["hero-live-search", "inside-meridian", "managed-research", "flow", "faq"].includes(anchor)) return;
    const frame = requestAnimationFrame(() => {
      const section = document.getElementById(anchor);
      section?.scrollIntoView({ block: "start", behavior: "instant" });
      if (anchor === "hero-live-search") section?.querySelector("textarea")?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div id="top" className="soty meridian-royal-home relative min-h-screen bg-[var(--soty-black)]">
      <ScrollProgress />
      <ScrollSilk />
      <SotyNav onNavigate={onNavigate} signedIn={signedIn} />

      <main className="relative z-10">
        <SotyHero>
          <DashboardPreview onOpen={() => onNavigate(signedIn ? "app" : "signup")} signedIn={signedIn} />
        </SotyHero>
        <section id="hero-live-search" tabIndex={-1} className="live-workbench" aria-labelledby="research-title">
          <div className="live-intro">
            <p className="motion-kicker">Live search</p>
            <h2 id="research-title" className="soty-display">Who do you want to reach?</h2>
            <p>Describe your buyer to find up to three prospects free. Check the evidence and any open questions before reaching out.</p>
            <a href="#managed-research">Request human review instead ↓</a>
          </div>
          <div className="min-w-0">
            <ResearchPreview examples={buyerExamples} signedIn={signedIn}
              onContinue={() => onNavigate(signedIn ? "app" : "signup")}
              previewLayout={({ form, result, busy, error, action }) => (
                <div className="text-ink">
                  {form}
                  {(result || busy || error) && (
                    <div className="workspace-enter mt-4 overflow-hidden rounded-xl border border-line bg-panel">
                      {(result?.kind === "prospect" || result?.kind === "candidate") && <p className="result-count">{1 + (result.additional?.length ?? 0)} of 3 {result.kind === "candidate" ? "promising prospects · verification needed" : "verified prospects found"}</p>}
                      <LiveResultPanel result={result} busy={busy} error={error} action={action} />
                    </div>
                  )}
                </div>
              )}
            />
          </div>
        </section>
        <WorkflowExplorer />
        <ManagedResearch />
        <SotyPricing onNavigate={onNavigate} />
        <SotyFaq />
      </main>

      <SotyFooter onNavigate={onNavigate} />
    </div>
  );
}
