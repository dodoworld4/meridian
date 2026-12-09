"use client";

import { ProductPricing, ProductSite } from "./product-site";

export default function PricingPage(_props: {
  onNavigate: (view: "home" | "login" | "signup" | "app") => void;
  onSelectPlan?: (plan: string) => void;
  currentPlan?: string;
}) {
  return <ProductSite active="pricing"><main><ProductPricing headingLevel={1} /></main></ProductSite>;
}
