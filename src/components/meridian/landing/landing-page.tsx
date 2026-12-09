"use client";

/*
 * LandingPage — the Meridian royal composition.
 *
 * One continuous world: a page-wide silk canvas that reacts to the
 * cursor and to scroll velocity (in the spirit of lamalama.com),
 * warm black grounds as translucent veils, ivory serif display type
 * and hairline rules. An inset frame holds the page like a plate in
 * a fine book. Dark only — no light mode:
 *
 *   silk (fixed, scroll-reactive) → hero → brand band → product →
 *   flow → command → stats → voices → pricing → faq → final CTA
 *   (waitlist) → footer closing on the atom wordmark.
 *
 * The whole composition leans subtly with scroll speed — the same
 * velocity language the background speaks.
 *
 * Everything lives in ./soty — the previous "Vellum/Halcyon" components
 * remain in this folder unused by the landing flow.
 */

import { ScrollProgress, VelocitySkew } from "./soty/soty-fx";
import { ScrollSilk } from "./soty/soty-scroll-silk";
import { SotyNav } from "./soty/soty-nav";
import { SotyHero } from "./soty/soty-hero";
import { SotyProductPreview } from "./soty/soty-product-preview";
import { MeridianExplainer } from "./soty/meridian-explainer";
import { ManagedResearch } from "./managed-research";
import { CommandBand, FlowBand, ProductBand, RoyalTicker, StatsBand, VoicesBand } from "./soty/soty-bands";
import { SotyCta, SotyFaq, SotyFooter, SotyPricing } from "./soty/soty-close";

export default function LandingPage({
  onNavigate,
}: {
  onNavigate: (v: "pricing" | "login" | "signup" | "app") => void;
}) {
  return (
    <div id="top" className="soty relative min-h-screen bg-[var(--soty-black)]">
      <ScrollProgress />
      <div className="soty-frame" aria-hidden />
      <ScrollSilk />
      <SotyNav onNavigate={onNavigate} />

      <main className="relative z-10">
        <VelocitySkew>
          <SotyHero onNavigate={onNavigate} />
          <RoyalTicker />
          <MeridianExplainer />
          <SotyProductPreview />
          <ProductBand onNavigate={onNavigate} />
          <FlowBand />
          <CommandBand />
          <StatsBand />
          <VoicesBand />
          <SotyPricing
            onNavigate={onNavigate}
            onSelectPlan={(plan) => {
              /* signed-out visitors always pass through signup first */
              onNavigate("signup");
              void plan;
            }}
          />
          <ManagedResearch />
          <SotyFaq />
          <SotyCta onNavigate={onNavigate} />
        </VelocitySkew>
      </main>

      <SotyFooter onNavigate={onNavigate} />
    </div>
  );
}
