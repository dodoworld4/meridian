"use client";

import { ArrowLeft } from "lucide-react";
import Nav from "./voiceos/nav";
import Footer from "./voiceos/footer";
import { SectionFaq } from "./voiceos/faq";
import { PricingTable } from "./voiceos/pricing-table";
import { PRICING_FOOTNOTES, TRIAL_DAYS } from "@/lib/entitlements";
import "./voiceos/voiceos.css";

export default function PricingPage({ onNavigate, onSelectPlan, currentPlan, signedIn }: {
  onNavigate: (view: "home" | "login" | "signup" | "app") => void;
  onSelectPlan?: (plan: string) => void;
  currentPlan?: string;
  signedIn: boolean;
}) {
  return (
    <div className="vos min-h-screen bg-white text-[#101318]">
      <Nav tone="light" signedIn={signedIn} onNavigate={view => {
        if (view === "pricing") window.scrollTo({ top: 0, behavior: "auto" });
        else onNavigate(view);
      }} />
      <main className="mx-auto max-w-[1280px] px-5 pb-12 pt-32 sm:px-8 sm:pt-36">
        <button onClick={() => onNavigate("home")} className="inline-flex items-center gap-2 text-sm font-medium text-[#175bb8]"><ArrowLeft size={16} /> Meridian home</button>
        <div className="mx-auto mt-8 max-w-3xl text-center">
          <p className="text-sm font-semibold text-[#175bb8]">Pricing</p>
          <h1 className="mt-3 text-[clamp(44px,6vw,80px)] font-bold leading-[1.04] tracking-[-0.04em]">Plans for your sales workflow.</h1>
          <p className="mt-5 text-lg leading-relaxed text-[#435164]">
            Start with a {TRIAL_DAYS}-day trial, then choose a plan for your workspace. {PRICING_FOOTNOTES.afterTrial}
          </p>
        </div>
        <div className="mt-10">
          <PricingTable onSelectPlan={onSelectPlan} currentPlan={currentPlan} surface="pricing" />
        </div>
      </main>
      <SectionFaq />
      <Footer onNavigate={view => onNavigate(view === "pricing" ? "home" : view)} />
    </div>
  );
}
