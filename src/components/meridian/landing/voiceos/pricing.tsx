"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { useState } from "react";
import { Reveal, Eyebrow } from "./ui";

/*
 * Pricing — home-page plans section with a monthly / annual billing toggle.
 * Annual = pay for 10 months, get 12 (≈17% off, "2 months free").
 * CTAs route through the hash router: signup first, plan intent carried.
 */

type Cycle = "monthly" | "annual";

const plans: {
  id: string;
  name: string;
  monthly: number | null; // null = free/custom
  annualTotal: number | null;
  unit: string;
  blurb: string;
  features: string[];
  featured: boolean;
  cta: string;
  href: string;
}[] = [
  {
    id: "trial",
    name: "Trial",
    monthly: null,
    annualTotal: null,
    unit: "Free · 7 days",
    blurb: "See the quality before you pay.",
    features: ["1 user", "1 active campaign", "20 research briefs", "No credit card required"],
    featured: false,
    cta: "Start free trial",
    href: "#/signup",
  },
  {
    id: "solo",
    name: "Solo",
    monthly: 29,
    annualTotal: 290,
    unit: "/ month",
    blurb: "For one person running outbound alone.",
    features: ["1 user", "3 active campaigns", "200 briefs per month", "ICP ranking on your home page"],
    featured: false,
    cta: "Choose Solo",
    href: "#/signup?plan=solo",
  },
  {
    id: "team",
    name: "Team",
    monthly: 79,
    annualTotal: 790,
    unit: "/ month",
    blurb: "For a pod that shares one pipeline.",
    features: [
      "3 users including admin",
      "10 active campaigns",
      "750 shared briefs per month",
      "Team access and lead assignment",
    ],
    featured: true,
    cta: "Choose Team",
    href: "#/signup?plan=team",
  },
  {
    id: "enterprise",
    name: "Enterprise",
    monthly: null,
    annualTotal: null,
    unit: "Custom",
    blurb: "For larger teams and managed research.",
    features: [
      "Custom users, campaigns and briefs",
      "Account-level controls",
      "Meridian Intelligence option",
      "Contact sales for terms",
    ],
    featured: false,
    cta: "Talk to us",
    href: "mailto:dodoworld04@gmail.com?subject=Meridian%20Enterprise",
  },
];

function priceLabel(p: (typeof plans)[number], cycle: Cycle) {
  if (p.monthly === null) return p.unit;
  if (cycle === "monthly") return `$${p.monthly}`;
  return `$${Math.round(p.annualTotal! / 12)}`;
}

export function SectionPricing() {
  const [cycle, setCycle] = useState<Cycle>("annual");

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
            first email. Start with the free trial — upgrade when it proves out.
          </p>

          {/* billing toggle */}
          <div className="mt-7 inline-flex items-center rounded-full border border-[#e2e6ec] bg-white p-1 vos-shadow-soft">
            {(
              [
                { id: "monthly", label: "Monthly" },
                { id: "annual", label: "Annual" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => setCycle(opt.id)}
                className={`relative cursor-pointer rounded-full px-5 py-2 text-[13.5px] font-medium transition-colors ${
                  cycle === opt.id ? "text-white" : "text-[#374151] hover:text-[#0a0a0a]"
                }`}
              >
                {cycle === opt.id && (
                  <motion.span
                    layoutId="pricing-cycle-pill"
                    className="absolute inset-0 rounded-full bg-[#126FF6]"
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  {opt.label}
                  {opt.id === "annual" && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        cycle === "annual" ? "bg-white/25 text-white" : "bg-[#eaf3ff] text-[#126FF6]"
                      }`}
                    >
                      2 months free
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </Reveal>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {plans.map((p, i) => (
            <Reveal key={p.id} delay={0.06 + i * 0.06} className="h-full">
              <div
                className={`flex h-full flex-col rounded-[26px] p-6 ${
                  p.featured
                    ? "vos-shadow-lift border border-[#cfe2fb] bg-gradient-to-b from-[#f6f9ff] to-[#eef5ff]"
                    : "vos-shadow-soft border border-[#eef1f5] bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-[15.5px] font-semibold text-[#0a0a0a]">{p.name}</h3>
                  {p.featured && (
                    <span className="rounded-full bg-[#126FF6] px-2.5 py-1 font-mono text-[10px] font-bold tracking-wide text-white">
                      MOST POPULAR
                    </span>
                  )}
                </div>

                <p className="mt-4">
                  {p.monthly === null ? (
                    <span className="text-[34px] font-semibold leading-none tracking-tight text-[#0a0a0a]">
                      {p.unit}
                    </span>
                  ) : (
                    <>
                      <span className="text-[40px] font-semibold leading-none tracking-tight text-[#0a0a0a]">
                        {priceLabel(p, cycle)}
                      </span>
                      <span className="ml-1 text-[14px] font-normal text-[#6b7280]">
                        / month
                      </span>
                    </>
                  )}
                </p>

                <p className="mt-1.5 h-4 text-[12px] text-[#6b7280]">
                  {p.monthly !== null &&
                    (cycle === "annual" ? (
                      <span>
                        ${p.annualTotal} billed yearly — 2 months free
                      </span>
                    ) : (
                      <span className="text-[#8a94a3]">billed monthly · cancel anytime</span>
                    ))}
                </p>

                <p className="mt-3 text-[13px] leading-relaxed text-[#4b5563]">{p.blurb}</p>

                <ul className="mt-5 space-y-2.5 text-[13.5px] leading-relaxed text-[#374151]">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check size={15} className="mt-[3px] shrink-0 text-[#126FF6]" />
                      {f}
                    </li>
                  ))}
                </ul>

                <a
                  href={p.href}
                  data-magnetic
                  className={`mt-6 inline-flex h-11 items-center justify-center rounded-full px-5 text-[14px] font-semibold transition-all duration-200 ${
                    p.featured
                      ? "vos-btn-blue text-white"
                      : "border border-[#e2e6ec] bg-white text-[#0a0a0a] hover:border-[#c9d6ea] hover:bg-[#f8fafd]"
                  }`}
                >
                  {p.cta}
                </a>
              </div>
            </Reveal>
          ))}
        </div>

        <p className="mt-8 text-center font-mono text-[11.5px] text-[#8a94a3]">
          Prices in USD. A brief covers one researched lead — imports and
          discovery don&rsquo;t consume briefs.
        </p>
      </div>
    </section>
  );
}
