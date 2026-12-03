"use client";

/*
 * Pricing — the royal edition.
 *
 * One page, one world: the same silk atmosphere, nav, pricing band, FAQ,
 * closing CTA and atom-wordmark footer the landing speaks. The standalone
 * #/pricing route is no longer a different site — it is the site.
 */

import { ScrollProgress } from "./soty/soty-fx";
import { ScrollSilk } from "./soty/soty-scroll-silk";
import { SotyNav } from "./soty/soty-nav";
import { SotyCta, SotyFaq, SotyFooter, SotyPricing } from "./soty/soty-close";

type PricingNavigate = (v: "home" | "login" | "signup" | "app") => void;

export default function PricingPage({
  onNavigate,
  onSelectPlan,
}: {
  onNavigate: PricingNavigate;
  onSelectPlan?: (plan: string) => void;
  /* accepted for signature compatibility; the royal tiers handle state visually */
  currentPlan?: string;
}) {
  return (
    <div id="top" className="soty relative min-h-screen bg-[var(--soty-black)]">
      <ScrollProgress />
      <div className="soty-frame" aria-hidden />
      <ScrollSilk />
      <SotyNav
        onNavigate={(v) => {
          if (v === "pricing") {
            window.scrollTo({ top: 0, behavior: "smooth" });
          } else {
            onNavigate(v);
          }
        }}
      />

      <main className="relative z-10">
        <SotyPricing
          onNavigate={(v) => onNavigate(v === "signup" ? "signup" : "login")}
          onSelectPlan={onSelectPlan}
        />
        <SotyFaq />
        <SotyCta onNavigate={(v) => onNavigate(v)} />
      </main>

      <SotyFooter
        onNavigate={(v) => {
          onNavigate(v === "pricing" ? "home" : v);
        }}
      />
    </div>
  );
}
