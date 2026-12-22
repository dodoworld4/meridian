"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MeridianLogo } from "@/components/meridian/landing/logo";
import { api, type BillingCycle, type UserDto } from "@/lib/client-api";
import {
  PAID_PLAN_IDS,
  PRICING_FOOTNOTES,
  chargeTotalFor,
  getEntitlement,
  isPaidTier,
  priceFor,
  type PaidTier,
} from "@/lib/entitlements";

interface CheckoutViewProps {
  plan: string | null;
  cycle: BillingCycle;
  user: UserDto;
  onUserUpdated: (user: UserDto) => void;
  onDone: (user: UserDto) => void;
  onBack: () => void;
}

/** Checkout screen for the selected plan — reads the plan id from the route. */
export default function CheckoutView({ plan, cycle, user, onDone, onBack }: CheckoutViewProps) {
  const [cycleState, setCycleState] = useState<BillingCycle>(cycle);
  const [status, setStatus] = useState<"idle" | "sending" | "requested" | "error">("idle");
  const [message, setMessage] = useState("");

  if (!isPaidTier(plan)) {
    return (
      <main className="min-h-screen bg-bgbg px-5 py-12 text-ink">
        <div className="mx-auto max-w-2xl">
          <MeridianLogo />
          <section className="glass mt-8 rounded-3xl p-6 sm:p-10">
            <h1 className="font-serif text-3xl">Choose a plan</h1>
            <p className="mt-2 text-sm text-inkmuted">
              Pick the plan you want access to. Prices are billed per workspace.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {PAID_PLAN_IDS.map((id) => {
                const tier = getEntitlement(id);
                return (
                  <a
                    key={id}
                    href={`#/checkout?plan=${id}&cycle=${cycleState}`}
                    className="rounded-2xl border border-line bg-panel p-4 transition-colors hover:border-line2 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <p className="font-medium">{tier.name}</p>
                    <p className="mt-1 text-2xl font-semibold">${priceFor(id, cycleState)}<span className="text-sm font-normal text-inkmuted"> / mo</span></p>
                    <p className="mt-1 text-xs text-inkmuted">{tier.briefs?.toLocaleString()} briefs / month</p>
                  </a>
                );
              })}
            </div>
            <div className="mt-6">
              <Button variant="outline" onClick={onBack}>Back to pricing</Button>
            </div>
          </section>
        </div>
      </main>
    );
  }

  const tier = getEntitlement(plan);
  const monthlyTotal = chargeTotalFor(plan, cycleState) ?? 0;
  const active = user.plan === plan;

  async function requestAccess() {
    if (status === "sending" || !isPaidTier(plan)) return;
    setStatus("sending");
    setMessage("");
    try {
      const result = await api.checkout(plan as PaidTier, cycleState);
      if (result.mode === "checkout" && result.url) {
        window.location.assign(result.url);
        return;
      }
      setStatus("requested");
      setMessage(result.message || "Your request is with Meridian.");
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Could not submit your request.");
    }
  }

  return (
    <main className="min-h-screen bg-bgbg px-5 py-12 text-ink">
      <div className="mx-auto max-w-2xl">
        <MeridianLogo />
        <section className="glass mt-8 rounded-3xl p-6 sm:p-10">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-gold">Plan access</p>
          <h1 className="mt-2 font-serif text-4xl">{tier.name}</h1>
          <p className="mt-2 text-sm text-inkmuted">{tier.tagline}</p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <p className="text-3xl font-semibold tabular-nums">
              ${priceFor(plan, cycleState)}<span className="text-base font-normal text-inkmuted"> / month</span>
            </p>
            <div role="group" aria-label="Billing period" className="inline-flex rounded-full border border-line bg-panel p-1 text-xs">
              {(["monthly", "annual"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={cycleState === option}
                  onClick={() => setCycleState(option)}
                  className={`rounded-full px-3 py-1.5 font-medium capitalize transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                    cycleState === option ? "bg-gold text-[var(--on-gold)]" : "text-inkmuted hover:text-ink"
                  }`}
                >
                  {option === "annual" ? "Annual · 2 months free" : "Monthly"}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-1.5 text-xs text-inkmuted">
            {cycleState === "annual"
              ? `$${monthlyTotal} billed yearly ($${priceFor(plan, "annual")} / month)`
              : "Billed monthly · cancel anytime"}
            {" · "}{tier.briefs?.toLocaleString()} briefs / month · up to {tier.seats} {tier.seats === 1 ? "seat" : "seats"}
          </p>

          <ul className="my-6 grid gap-2 text-sm text-inkmuted sm:grid-cols-2">
            {tier.features.map((feature) => (
              <li key={feature} className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
                <span>{feature}</span>
              </li>
            ))}
          </ul>

          <div className="rounded-xl border border-line bg-bg2 p-4 text-sm text-inkmuted">
            <p>{PRICING_FOOTNOTES.activation}</p>
            <p className="mt-1">Requesting access does not charge you — Meridian confirms payment before activating paid plans.</p>
          </div>

          {status === "requested" || active ? (
            <div role="status" className="mt-5 rounded-xl border border-goldline bg-goldsoft p-4 text-sm text-ink">
              <p className="font-medium">
                {active ? `Your workspace is on ${tier.name}.` : "Access requested."}
              </p>
              <p className="mt-1 text-inkmuted">
                {active
                  ? "Your plan limits are live across the workspace."
                  : message || "We have your request and will follow up with payment details."}
              </p>
            </div>
          ) : status === "error" ? (
            <p role="alert" className="mt-4 text-sm text-destructive">{message}</p>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-3">
            {!active && status !== "requested" && (
              <Button onClick={() => void requestAccess()} disabled={status === "sending"}>
                {status === "sending" && <Loader2 className="size-4 animate-spin" />}
                Request access to {tier.name}
              </Button>
            )}
            <Button variant="outline" onClick={() => onDone(user)}>Open workspace</Button>
            <Button variant="ghost" onClick={onBack}>Back to pricing</Button>
          </div>
        </section>
      </div>
    </main>
  );
}
