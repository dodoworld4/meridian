"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { useState, type MouseEvent } from "react";
import { api } from "@/lib/client-api";
import {
  PAID_PLAN_IDS,
  PLAN_CATALOG,
  PRICING_FOOTNOTES,
  TRIAL_DAYS,
  chargeTotalFor,
  priceFor,
  type BillingCycle,
  type PlanTier,
} from "@/lib/entitlements";
import { Reveal } from "./ui";

type Surface = "home" | "pricing";

/**
 * The one pricing table. Rendered by the homepage section, /research/pricing
 * and the in-app #/pricing view so every surface shows the same tiers, the
 * same annual default, the same CTAs and the same footnotes.
 */
export function PricingTable({
  onSelectPlan,
  currentPlan,
  surface = "pricing",
}: {
  onSelectPlan?: (plan: PlanTier) => void;
  currentPlan?: string;
  surface?: Surface;
}) {
  const [cycle, setCycle] = useState<BillingCycle>("annual");
  const trial = PLAN_CATALOG.trial;

  function hrefFor(id: PlanTier) {
    if (id === "trial") return "/#/signup";
    if (id === "enterprise") return "/contact";
    return `/#/checkout?plan=${id}&cycle=${cycle}`;
  }

  function choose(event: MouseEvent<HTMLAnchorElement>, id: PlanTier) {
    if (id !== "trial" && id !== "enterprise") {
      void api.trackEvent("upgrade_clicked", { plan: id, cycle, surface });
    }
    if (!onSelectPlan || id === "enterprise") return;
    event.preventDefault();
    onSelectPlan(id);
  }

  return (
    <div>
      {/* trial band */}
      <Reveal className="mt-8">
        <div className="vos-shadow-soft flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#eef1f5] bg-white px-6 py-5">
          <div>
            <p className="text-[15.5px] font-semibold text-[#0a0a0a]">
              {trial.name} — {TRIAL_DAYS} days, {trial.briefs} briefs
            </p>
            <p className="mt-1 text-[13.5px] text-[#4b5563]">
              {trial.tagline} {PRICING_FOOTNOTES.afterTrial}
            </p>
          </div>
          <a
            href={hrefFor("trial")}
            onClick={(event) => choose(event, "trial")}
            data-magnetic
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-full border border-[#e2e6ec] bg-white px-5 text-[14px] font-semibold text-[#0a0a0a] transition-all duration-200 hover:border-[#c9d6ea] hover:bg-[#f8fafd]"
          >
            {trial.cta}
          </a>
        </div>
      </Reveal>

      {/* billing toggle — annual by default */}
      <Reveal className="mt-6 flex justify-center">
        <div
          role="group"
          aria-label="Billing period"
          className="inline-flex items-center rounded-full border border-[#e2e6ec] bg-white p-1 vos-shadow-soft"
        >
          {(
            [
              { id: "monthly", label: "Monthly" },
              { id: "annual", label: "Annual" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={cycle === opt.id}
              onClick={() => setCycle(opt.id)}
              className={`relative cursor-pointer rounded-full px-5 py-2 text-[13.5px] font-medium transition-colors ${
                cycle === opt.id ? "text-white" : "text-[#374151] hover:text-[#0a0a0a]"
              }`}
            >
              {cycle === opt.id && (
                <motion.span
                  layoutId={`pricing-cycle-pill-${surface}`}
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

      {/* four tiers: Solo, Team, Scale, Enterprise */}
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {PAID_PLAN_IDS.map((id, index) => {
          const p = PLAN_CATALOG[id];
          const isCurrent = currentPlan === id;
          return (
            <Reveal key={id} delay={0.06 + index * 0.06} className="h-full">
              <div
                className={`flex h-full flex-col rounded-[26px] p-6 ${
                  p.highlight
                    ? "vos-shadow-lift border border-[#cfe2fb] bg-gradient-to-b from-[#f6f9ff] to-[#eef5ff]"
                    : "vos-shadow-soft border border-[#eef1f5] bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[15.5px] font-semibold text-[#0a0a0a]">{p.name}</h3>
                  {isCurrent ? (
                    <span className="rounded-full border border-[#cfe2fb] bg-white px-2.5 py-1 font-mono text-[10px] font-bold tracking-wide text-[#126FF6]">
                      CURRENT PLAN
                    </span>
                  ) : p.highlight ? (
                    <span className="rounded-full bg-[#126FF6] px-2.5 py-1 font-mono text-[10px] font-bold tracking-wide text-white">
                      MOST POPULAR
                    </span>
                  ) : null}
                </div>

                <p className="mt-4">
                  <span className="text-[40px] font-semibold leading-none tracking-tight text-[#0a0a0a]">
                    ${priceFor(id, cycle)}
                  </span>
                  <span className="ml-1 text-[14px] font-normal text-[#6b7280]">/ month</span>
                </p>
                <p className="mt-1.5 h-4 text-[12px] text-[#6b7280]">
                  {cycle === "annual" ? (
                    <span>${chargeTotalFor(id, "annual")} billed yearly — 2 months free</span>
                  ) : (
                    <span className="text-[#8a94a3]">billed monthly · cancel anytime</span>
                  )}
                </p>

                <p className="mt-3 text-[13px] leading-relaxed text-[#4b5563]">{p.tagline}</p>

                <ul className="mt-5 space-y-2.5 text-[13.5px] leading-relaxed text-[#374151]">
                  {p.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check size={15} className="mt-[3px] shrink-0 text-[#126FF6]" aria-hidden />
                      {feature}
                    </li>
                  ))}
                </ul>

                <a
                  href={hrefFor(id)}
                  onClick={(event) => choose(event, id)}
                  data-magnetic
                  aria-current={isCurrent ? "true" : undefined}
                  className={`mt-auto pt-6 inline-flex h-11 items-center justify-center rounded-full px-5 text-[14px] font-semibold transition-all duration-200 ${
                    p.highlight
                      ? "vos-btn-blue text-white"
                      : "border border-[#e2e6ec] bg-white text-[#0a0a0a] hover:border-[#c9d6ea] hover:bg-[#f8fafd]"
                  }`}
                >
                  {isCurrent ? "Your current plan" : p.cta}
                </a>
              </div>
            </Reveal>
          );
        })}

        {/* Enterprise */}
        <Reveal delay={0.24} className="h-full">
          <div className="vos-shadow-soft flex h-full flex-col rounded-[26px] border border-[#eef1f5] bg-white p-6">
            <h3 className="text-[15.5px] font-semibold text-[#0a0a0a]">{PLAN_CATALOG.enterprise.name}</h3>
            <p className="mt-4">
              <span className="text-[34px] font-semibold leading-none tracking-tight text-[#0a0a0a]">Custom</span>
            </p>
            <p className="mt-1.5 h-4 text-[12px] text-[#8a94a3]">annual or monthly terms</p>
            <p className="mt-3 text-[13px] leading-relaxed text-[#4b5563]">{PLAN_CATALOG.enterprise.tagline}</p>
            <ul className="mt-5 space-y-2.5 text-[13.5px] leading-relaxed text-[#374151]">
              {PLAN_CATALOG.enterprise.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <Check size={15} className="mt-[3px] shrink-0 text-[#126FF6]" aria-hidden />
                  {feature}
                </li>
              ))}
            </ul>
            <a
              href={hrefFor("enterprise")}
              data-magnetic
              className="mt-auto pt-6 inline-flex h-11 items-center justify-center rounded-full border border-[#e2e6ec] bg-white px-5 text-[14px] font-semibold text-[#0a0a0a] transition-all duration-200 hover:border-[#c9d6ea] hover:bg-[#f8fafd]"
            >
              {PLAN_CATALOG.enterprise.cta}
            </a>
          </div>
        </Reveal>
      </div>

      <Reveal delay={0.1}>
        <div className="mx-auto mt-8 max-w-3xl space-y-1.5 text-center font-mono text-[11.5px] leading-relaxed text-[#8a94a3]">
          <p>{PRICING_FOOTNOTES.briefs}</p>
          <p>{PRICING_FOOTNOTES.billing}</p>
          <p>{PRICING_FOOTNOTES.activation} {PRICING_FOOTNOTES.afterTrial}</p>
          <p>{PRICING_FOOTNOTES.allowance}</p>
        </div>
      </Reveal>
    </div>
  );
}
