"use client";

import ResearchPreview from "@/components/meridian/auth/research-preview";
import { ManagedResearch } from "./managed-research";
import LiveResultPanel from "./live-result-panel";
import { ScrollProgress, VelocitySkew } from "./soty/soty-fx";
import { ScrollSilk } from "./soty/soty-scroll-silk";
import { SotyNav } from "./soty/soty-nav";
import { SotyHero } from "./soty/soty-hero";
import { CommandBand, FlowBand, ProductBand, RoyalTicker } from "./soty/soty-bands";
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
  return (
    <div id="top" className="soty meridian-royal-home relative min-h-screen bg-[var(--soty-black)]">
      <ScrollProgress />
      <div className="soty-frame" aria-hidden />
      <ScrollSilk />
      <SotyNav onNavigate={onNavigate} />

      <main className="relative z-10">
        <SotyHero onNavigate={onNavigate} />
        <section aria-label="Optional live research preview">
          <h2 className="pt-10 text-center text-2xl font-semibold text-white">Find up to 3 prospects free</h2>
          <p className="mx-auto mt-3 max-w-xl px-5 text-center text-white/80">Describe your buyer. We’ll show up to three people with sources and suggested openers. Check any unverified criteria before outreach.</p>
          <div id="hero-live-search" className="relative z-10 mx-auto w-full max-w-2xl scroll-mt-24 px-5 pb-10 sm:px-8">
            <ResearchPreview examples={buyerExamples} signedIn={signedIn}
              onContinue={() => onNavigate(signedIn ? "app" : "signup")}
              previewLayout={({ form, result, busy, error, action }) => (
                <div className="text-ink">
                  {form}
                  {(result || busy || error) && (
                    <div className="mt-4 overflow-hidden rounded-xl border border-line bg-panel">
                      {result?.kind === "prospect" ? <><p className="p-4 font-semibold">{1 + (result.additional?.length ?? 0)} of 3 prospects found</p>{[result, ...(result.additional ?? [])].map(person => <LiveResultPanel key={person.name} result={person} busy={false} error="" action={null} />)}<div className="p-4">{action}</div></> : <LiveResultPanel result={result} busy={busy} error={error} action={action} />}
                    </div>
                  )}
                </div>
              )}
            />
          </div>
        </section>
        <ManagedResearch />
        <VelocitySkew>
          <RoyalTicker />
          <ProductBand onNavigate={onNavigate} />
          <FlowBand />
          <CommandBand />
          <SotyPricing onNavigate={onNavigate} />
          <SotyFaq />
        </VelocitySkew>
      </main>

      <SotyFooter onNavigate={onNavigate} />
    </div>
  );
}
