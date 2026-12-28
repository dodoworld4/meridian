"use client";

import type { PlanTier } from "@/lib/entitlements";
import { Reveal, Eyebrow } from "./ui";
import { PricingTable } from "./pricing-table";

/** Pricing — home-page plans section. Renders the shared PricingTable. */
export function SectionPricing({ onSelectPlan }: { onSelectPlan?: (plan: PlanTier) => void }) {
  return (
    <section id="pricing" className="px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Reveal className="text-center">
          <Eyebrow>Pricing</Eyebrow>
          <h2 className="mt-4 text-[clamp(34px,5vw,58px)] font-semibold leading-tight tracking-tight text-[#101318]">
            Research that pays for itself
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-[17px] leading-relaxed text-[#4b5563]">
            Every plan includes source-linked briefs, ICP ranking and the draft
            first email. Start with the free trial, and upgrade when it proves out.
          </p>
        </Reveal>

        <PricingTable onSelectPlan={onSelectPlan} surface="home" />
      </div>
    </section>
  );
}
