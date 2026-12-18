"use client";

import { useEffect } from "react";
import Nav from "./nav";
import Hero from "./hero";
<<<<<<< HEAD
import { SectionHighlight } from "./features";
import { SectionSteps } from "./steps";
import { SectionDataTrust } from "./data-trust";
import { SectionFaq } from "./faq";
import { SectionFinalCta } from "./final-cta";
import Footer from "./footer";
import ResearchPreview from "@/components/meridian/auth/research-preview";
import LiveResultPanel from "../live-result-panel";
import "./voiceos.css";

const examples = [
  { label: "Sales onboarding", brief: "I sell sales onboarding software to VPs of Sales at B2B SaaS companies that are hiring account executives." },
  { label: "Finance operations", brief: "I sell financial reporting automation to CFOs at large US software companies." },
  { label: "Recruiting", brief: "I sell technical recruiting services to engineering leaders at US cybersecurity companies with open engineering roles." },
];

export default function VoiceosLanding({ signedIn, onNavigate }: {
=======
import {
  SectionHighlight,
  SectionCompare,
  SectionChips,
  SectionSignals,
} from "./features";
import { SectionSteps } from "./steps";
import { SectionDataTrust } from "./data-trust";
import { SectionWallOfLove } from "./wall-of-love";
import { SectionFaq } from "./faq";
import { SectionFinalCta } from "./final-cta";
import Footer from "./footer";
import "./voiceos.css";

const SECTION_ANCHORS = [
  "product",
  "workflow",
  "intelligence",
  "pricing-faq",
  "cta",
  "top",
];

export default function VoiceosLanding({
  signedIn,
  onNavigate,
}: {
>>>>>>> origin/main
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
}) {
  useEffect(() => {
<<<<<<< HEAD
    const anchor = window.location.hash.slice(1).replace(/^[/]/, "");
    if (!["product", "workflow", "intelligence", "pricing-faq", "cta", "live-research"].includes(anchor)) return;
    const frame = requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView({ block: "start", behavior: "instant" }));
=======
    // Deep links like /#product should still land on their section.
    const anchor = window.location.hash.replace(/^#\/?/, "");
    if (!SECTION_ANCHORS.includes(anchor)) return;
    const frame = requestAnimationFrame(() => {
      document
        .getElementById(anchor)
        ?.scrollIntoView({ block: "start", behavior: "instant" });
    });
>>>>>>> origin/main
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div id="top" className="vos relative min-h-screen bg-white">
      <Nav signedIn={signedIn} onNavigate={onNavigate} />
<<<<<<< HEAD
      <main>
        <Hero signedIn={signedIn} onNavigate={onNavigate} />
        <section id="live-research" className="mx-auto max-w-[1120px] scroll-mt-24 px-5 py-16 sm:py-24">
          <div className="grid items-start gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
            <div>
              <p className="text-sm font-semibold text-[#175bb8]">Live research</p>
              <h2 className="mt-3 text-[clamp(34px,4.5vw,60px)] font-bold leading-[1.06] tracking-[-0.04em]">Who do you want to reach?</h2>
              <p className="mt-4 text-lg leading-relaxed text-[#435164]">Describe your buyer to find up to three prospects. Review the sources and any verification notes before reaching out.</p>
              <a href="/research/managed#managed-research" className="mt-5 inline-block font-medium text-[#175bb8] underline">Request human review</a>
            </div>
            <div className="research-live-panel">
              <ResearchPreview examples={examples} signedIn={signedIn}
                onContinue={() => onNavigate(signedIn ? "app" : "signup")}
                previewLayout={({ form, result, busy, error, action }) => <div>
                  {form}
                  {(result || busy || error) && <div className="mt-4 overflow-hidden rounded-xl border border-[#d9e1eb] bg-white text-[#151c26]">
                    <LiveResultPanel result={result} busy={busy} error={error} action={action} />
                  </div>}
                </div>} />
            </div>
          </div>
        </section>
        <SectionHighlight />
        <SectionSteps />
        <SectionDataTrust />
        <SectionFaq />
        <SectionFinalCta signedIn={signedIn} onNavigate={onNavigate} />
      </main>
=======
      <Hero signedIn={signedIn} onNavigate={onNavigate} />
      <SectionHighlight />
      <SectionCompare />
      <SectionChips />
      <SectionSignals />
      <SectionSteps />
      <SectionDataTrust />
      <SectionWallOfLove />
      <SectionFaq />
      <SectionFinalCta signedIn={signedIn} onNavigate={onNavigate} />
>>>>>>> origin/main
      <Footer onNavigate={onNavigate} />
    </div>
  );
}
