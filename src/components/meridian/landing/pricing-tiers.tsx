"use client";

import { Check } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { PLANS, type PlanId } from "@/lib/plans";
import { Rise, SpotlightCard } from "./fx";
import { btnLime, btnOutline, btnPrimary, focusRing } from "./sections";

const TIER_ORDER: PlanId[] = ["free", "pro", "scale"];

export function PricingTiers({
  onSelectPlan,
  currentPlan,
}: {
  onSelectPlan?: (plan: string) => void;
  currentPlan?: string;
}) {
  const [annual, setAnnual] = useState(false);

  return (
    <div>
      {/* billing toggle */}
      <Rise className="mt-10 flex justify-center">
        <div
          role="group"
          aria-label="Billing period"
          className="inline-flex items-center rounded-full border border-line2 bg-panel p-1 shadow-[0_14px_36px_-20px_rgba(20,21,26,0.4)]"
        >
          <button
            type="button"
            onClick={() => setAnnual(false)}
            aria-pressed={!annual}
            className={cn(
              "rounded-full px-4 py-1.5 text-[13px] font-medium transition-all duration-300",
              focusRing,
              !annual
                ? "bg-gold text-[var(--on-gold)] shadow-[0_10px_24px_-10px_rgba(30,53,36,0.7)]"
                : "text-inkmuted hover:text-ink",
            )}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setAnnual(true)}
            aria-pressed={annual}
            className={cn(
              "rounded-full px-4 py-1.5 text-[13px] font-medium transition-all duration-300",
              focusRing,
              annual
                ? "bg-gold text-[var(--on-gold)] shadow-[0_10px_24px_-10px_rgba(30,53,36,0.7)]"
                : "text-inkmuted hover:text-ink",
            )}
          >
            Annual{" "}
            <span className={annual ? "text-[var(--on-gold)]/70" : "text-gold"}>−20%</span>
          </button>
        </div>
      </Rise>

      {/* tiers */}
      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {TIER_ORDER.map((id, i) => {
          const t = PLANS[id];
          const isCurrent = currentPlan === t.id;
          const isFree = t.id === "free";
          const dark = Boolean(t.highlight);
          const price = annual ? t.priceAnnual : t.price;
          return (
            <Rise key={t.id} delay={i * 110} className="h-full">
              <SpotlightCard
                className={cn(
                  "lift relative flex h-full flex-col rounded-3xl border p-7",
                  dark
                    ? "border-gold bg-gold text-[var(--on-gold)] shadow-[0_44px_90px_-44px_rgba(30,53,36,0.7)]"
                    : "border-line bg-panel shadow-[0_1px_2px_rgba(20,21,26,0.04),0_18px_44px_-22px_rgba(20,21,26,0.16)]",
                  isCurrent
                    ? dark
                      ? "ring-2 ring-lime/60"
                      : "ring-1 ring-goldline/80"
                    : "",
                )}
              >
                {/* lime rule for the highlighted tier */}
                {t.highlight ? (
                  <span
                    className="absolute inset-x-0 top-0 h-[3px] rounded-t-3xl bg-lime"
                    aria-hidden
                  />
                ) : null}

                {isCurrent ? (
                  <span className="absolute -top-3 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-goldline bg-panel px-3 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-gold">
                    Current plan
                  </span>
                ) : t.highlight ? (
                  <span
                    className="pop-in absolute -top-3 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-lime px-3 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-limeink shadow-[0_12px_30px_-10px_rgba(150,189,47,0.55)]"
                    style={{ "--pop-delay": "320ms" } as CSSProperties}
                  >
                    Most popular
                  </span>
                ) : null}

                <p
                  className={cn(
                    "relative z-10 font-mono text-[11px] uppercase tracking-[0.22em]",
                    dark ? "text-[var(--on-gold)]/70" : "text-inkfaint",
                  )}
                >
                  {t.name}
                </p>

                <div className="relative z-10 mt-4 flex items-baseline gap-2">
                  {!isFree && annual ? (
                    <span
                      className={cn(
                        "text-[15px] line-through",
                        dark ? "text-[var(--on-gold)]/60" : "text-inkfaint",
                      )}
                    >
                      ${t.price}
                    </span>
                  ) : null}
                  <span
                    className={cn(
                      "text-[42px] font-semibold leading-none tracking-[-0.02em] tabular-nums",
                      dark ? "text-[var(--on-gold)]" : "text-ink",
                    )}
                  >
                    ${price}
                  </span>
                  <span
                    className={cn(
                      "text-[13px]",
                      dark ? "text-[var(--on-gold)]/60" : "text-inkfaint",
                    )}
                  >
                    / mo
                  </span>
                </div>
                <p
                  className={cn(
                    "relative z-10 mt-2.5 font-mono text-[9px] uppercase tracking-[0.18em]",
                    dark ? "text-[var(--on-gold)]/60" : "text-inkfaint",
                  )}
                >
                  {isFree
                    ? "Free forever — no card"
                    : annual
                      ? "Billed annually — save 20%"
                      : "Billed monthly"}
                </p>

                <p
                  className={cn(
                    "relative z-10 mt-3 text-[13.5px]",
                    dark ? "text-[var(--on-gold)]/75" : "text-inkmuted",
                  )}
                >
                  {t.tagline}
                </p>

                <ul
                  className={cn(
                    "relative z-10 mt-6 flex flex-1 flex-col gap-2.5 border-t pt-6",
                    dark ? "border-everline" : "border-line",
                  )}
                >
                  {t.features.map((f) => (
                    <li
                      key={f}
                      className={cn(
                        "flex items-start gap-2.5 text-[13.5px]",
                        dark ? "text-[var(--on-gold)]/85" : "text-inkmuted",
                      )}
                    >
                      <Check
                        className={cn(
                          "mt-0.5 size-3.5 shrink-0",
                          dark ? "text-lime" : "text-gold",
                        )}
                        aria-hidden
                      />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => onSelectPlan?.(t.id)}
                  disabled={isCurrent}
                  className={cn(
                    "relative z-10 mt-7 w-full",
                    isCurrent
                      ? dark
                        ? "cursor-default border border-lime/40 bg-white/10 text-[var(--on-gold)]"
                        : "cursor-default border border-goldline bg-goldsoft text-gold2"
                      : dark
                        ? btnLime
                        : isFree
                          ? btnOutline
                          : btnPrimary,
                    focusRing,
                  )}
                >
                  {isCurrent
                    ? "Your current plan"
                    : isFree
                      ? "Start free"
                      : `Upgrade to ${t.name}`}
                </button>
              </SpotlightCard>
            </Rise>
          );
        })}
      </div>

      <Rise delay={140}>
        <p className="mx-auto mt-10 max-w-[720px] text-center font-mono text-[9.5px] uppercase leading-relaxed tracking-[0.18em] text-inkfaint">
          Every plan includes deep research briefs, priority ranking and intent-based drafts — the
          free plan never needs a credit card
        </p>
      </Rise>
    </div>
  );
}
