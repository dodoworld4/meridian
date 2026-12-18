"use client";

import { useEffect } from "react";
import Nav from "./nav";
import Hero from "./hero";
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
/* voiceos.css is imported globally in src/app/layout.tsx so inner
   pages (research, legal, 404) share the same tokens. */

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
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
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
      <Nav signedIn={signedIn} onNavigate={onNavigate} />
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
      <Footer onNavigate={onNavigate} />
    </div>
  );
}
