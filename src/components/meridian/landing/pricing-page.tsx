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
    <div className="vos min-h-screen bg-[#f7f7f8] text-[#111318]">
      <Nav tone="light" signedIn={signedIn} onNavigate={view => {
        if (view === "pricing") window.scrollTo({ top: 0, behavior: "auto" });
        else onNavigate(view);
      }} />
      <main>
        <section className="border-b border-[#e5e7eb] bg-[#f7f7f8] px-5 py-14 sm:px-6 sm:py-16">
          <div className="mx-auto max-w-6xl">
            <button
              type="button"
              onClick={() => onNavigate("home")}
              className="inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] font-medium text-[#4b5563] transition-colors hover:text-[#111318]"
            >
              <ArrowLeft size={14} /> Meridian home
            </button>
            <div className="mx-auto mt-6 max-w-2xl text-center">
              <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#1d4ed8]">Pricing</p>
              <h1 className="mt-2.5 text-[clamp(32px,5vw,52px)] font-semibold leading-[1.06] tracking-[-0.03em] text-[#111318]">
                Simple plans for outbound research.
              </h1>
              <p className="mt-4 text-[16px] leading-relaxed text-[#4b5563]">
                Start with a {TRIAL_DAYS}-day free trial, then pick the brief allowance your workspace needs. {PRICING_FOOTNOTES.afterTrial}
              </p>
            </div>
          </div>
        </section>

        <section className="bg-white px-5 py-14 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <PricingTable onSelectPlan={onSelectPlan} currentPlan={currentPlan} surface="pricing" />
          </div>
        </section>
      </main>
      <div className="border-t border-[#e5e7eb] bg-[#f7f7f8]">
        <SectionFaq />
      </div>
      <Footer onNavigate={view => onNavigate(view === "pricing" ? "home" : view)} />
    </div>
  );
}
