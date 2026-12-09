"use client";

import { PublicShell } from "./public-shell";
import { PublicPricing } from "./public-pricing";

export default function PricingPage(_props: {
  onNavigate: (view: "home" | "login" | "signup" | "app") => void;
  onSelectPlan?: (plan: string) => void;
  currentPlan?: string;
}) {
  return (
    <PublicShell active="pricing">
      <main><PublicPricing headingLevel={1} /></main>
    </PublicShell>
  );
}
