import Link from "next/link";
import { Check } from "lucide-react";
import { PLANS } from "@/lib/plans";

export function PublicPricing({ headingLevel = 2 }: { headingLevel?: 1 | 2 }) {
  const plan = PLANS.pro;
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <section id="pricing" className="meridian-frame meridian-section scroll-mt-8">
      <div className="grid gap-8 rounded-2xl border border-line bg-panel p-6 sm:p-9 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
        <div>
          <Heading className="meridian-section-heading">One plan for Meridian</Heading>
          <p className="mt-5 text-3xl font-semibold tracking-tight">US${plan.price}<span className="ml-2 text-base font-normal text-inkmuted">/ month</span></p>
          <Link href="/#/signup" className="meridian-action mt-6">Create a workspace</Link>
          <p className="mt-4 text-sm text-inkmuted">Paid activation is pending. No payment is collected at signup.</p>
        </div>
        <ul className="grid content-center gap-3.5 text-sm sm:text-base">
          {plan.features.map((feature) => <li key={feature} className="flex items-start gap-3"><Check size={17} className="mt-1 shrink-0 text-gold" aria-hidden />{feature}</li>)}
        </ul>
      </div>
    </section>
  );
}
