"use client";

import { useEffect } from "react";
import type { PlanTier } from "@/lib/entitlements";
import Nav from "./nav";
import Hero from "./hero";
import MotionLayer from "./motion-layer";
import { MarqueeBand } from "./marquee";
import { IntegrationsStrip } from "./integrations";
import { ResearchValue } from "./research-value";
import { IcpRanking } from "./icp-ranking";
import { SectionSteps } from "./steps";
import { SectionPricing } from "./pricing";
import { SectionDataTrust } from "./data-trust";
import { SectionFaq } from "./faq";
import { SectionFinalCta } from "./final-cta";
import Footer from "./footer";
import LightRaysBackdrop from "./light-rays-backdrop";
/* voiceos.css is imported globally in src/app/layout.tsx so inner
   pages (research, legal, 404) share the same tokens. */

const SECTION_ANCHORS = [
  "product",
  "ranking",
  "workflow",
  "pricing",
  "intelligence",
  "pricing-faq",
  "cta",
  "top",
];

export default function VoiceosLanding({
  signedIn,
  onNavigate,
  onSelectPlan,
}: {
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
  onSelectPlan?: (plan: PlanTier) => void;
}) {
  useEffect(() => {
    // Deep links like /#product should still land on their section.
    const anchor = window.location.hash.replace(/^#\/?/, "");
    if (!SECTION_ANCHORS.includes(anchor)) return;
    const frame = requestAnimationFrame(() => {
      document
        .getElementById(anchor)
        ?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div id="top" className="vos relative min-h-screen bg-white">
      {/* the hero's light-warp rays carried down the whole page, behind
          every section (no particles — streaks only) */}
      <LightRaysBackdrop />
      <div className="relative z-10">
        {/* bra-ko-inspired interaction chrome: adaptive cursor, magnetic
            buttons, smooth scrolling. No-ops on touch / reduced motion. */}
        <MotionLayer />
        <Nav signedIn={signedIn} onNavigate={onNavigate} />
        <Hero signedIn={signedIn} onNavigate={onNavigate} />
        <IntegrationsStrip />
        <ResearchValue />
        <IcpRanking />
        <SectionSteps />
        <SectionPricing onSelectPlan={onSelectPlan} />
        <SectionDataTrust />
        <MarqueeBand />
        <SectionFaq />
        <SectionFinalCta signedIn={signedIn} onNavigate={onNavigate} />
        <Footer onNavigate={onNavigate} />
      </div>
    </div>
  );
}
