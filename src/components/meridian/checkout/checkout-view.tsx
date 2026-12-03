"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  CreditCard,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MeridianLogo } from "@/components/meridian/landing/logo";
import { BorderBeam } from "@/components/meridian/landing/fx";
import { api, type BillingCycle, type PaymentDto, type UserDto } from "@/lib/client-api";
import { PLANS, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

interface CheckoutViewProps {
  plan: string | null;
  cycle: BillingCycle;
  user: UserDto;
  onUserUpdated: (u: UserDto) => void;
  onDone: (u: UserDto) => void;
  onBack: () => void;
}

function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 19);
  return digits.replace(/(.{4})/g, "$1 ").trim();
}

function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export default function CheckoutView({ plan, cycle: initialCycle, user, onUserUpdated, onDone, onBack }: CheckoutViewProps) {
  const [cycle, setCycle] = useState<BillingCycle>(initialCycle);
  const [cardName, setCardName] = useState(user.name || "");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvc, setCardCvc] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<PaymentDto | null>(null);

  const planId = plan && plan in PLANS ? (plan as PlanId) : null;
  const planConfig = planId ? PLANS[planId] : null;

  const price = useMemo(() => {
    if (!planConfig) return 0;
    return cycle === "annual" ? planConfig.priceAnnual * 12 : planConfig.price;
  }, [planConfig, cycle]);

  const cardDigits = cardNumber.replace(/\D/g, "");

  /* ---- success state (checked first — the plan has already changed at this point) ---- */

  if (receipt) {
    return (
      <CheckoutShell onBack={onBack}>
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="card-float relative mx-auto mt-10 max-w-lg overflow-hidden rounded-3xl p-8 text-center"
        >
          <BorderBeam className="rounded-3xl" duration={5} />
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.15, type: "spring", stiffness: 220, damping: 14 }}
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-goldsoft"
          >
            <BadgeCheck className="h-9 w-9 text-gold" />
          </motion.div>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight">
            Welcome to <em className="si text-shine">{planConfig!.name}</em>
          </h1>
          <p className="mt-2 text-sm text-inkmuted">
            Your subscription is active — every {planConfig!.name} limit is unlocked right now.
          </p>
          <div className="mt-6 rounded-xl border border-line bg-bg2/60 p-4 text-left font-mono text-[11px] leading-relaxed text-inkmuted">
            <p>RECEIPT&nbsp;&nbsp;{receipt.reference}</p>
            <p>PLAN&nbsp;&nbsp;&nbsp;&nbsp;{receipt.plan} — {receipt.cycle}</p>
            <p>AMOUNT&nbsp;&nbsp;${(receipt.amount / 100).toFixed(2)}</p>
            <p>STATUS&nbsp;&nbsp;{receipt.status.toUpperCase()} (sandbox)</p>
          </div>
          <Button
            onClick={() => onDone(user)}
            className="mt-7 h-11 w-full rounded-full bg-lime text-[14.5px] font-semibold text-limeink shadow-[0_12px_30px_-14px_rgba(95,47,180,0.55)] hover:bg-[#6d3ac9]"
          >
            Go to dashboard <ArrowRight className="h-4 w-4" />
          </Button>
        </motion.div>
      </CheckoutShell>
    );
  }

  /* ---- edge states ---- */

  if (!planId || planId === "free") {
    return (
      <CheckoutShell onBack={onBack}>
        <EmptyState
          title="Pick a plan first"
          body="Choose the plan that fits your outbound volume — you can upgrade or downgrade at any time from Settings."
        >
          <Button
            onClick={onBack}
            className="mt-6 h-11 rounded-full bg-lime px-6 text-[14px] font-semibold text-limeink shadow-[0_12px_30px_-14px_rgba(95,47,180,0.55)] hover:bg-[#6d3ac9]"
          >
            View plans <ArrowRight className="h-4 w-4" />
          </Button>
        </EmptyState>
      </CheckoutShell>
    );
  }

  if (user.plan === planId) {
    return (
      <CheckoutShell onBack={onBack}>
        <EmptyState
          icon={<BadgeCheck className="h-8 w-8 text-gold" />}
          title={`You're already on ${planConfig!.name}`}
          body="Your subscription is active and all plan limits are live across the product."
        >
          <Button
            onClick={() => onDone(user)}
            className="mt-6 h-11 rounded-full bg-lime px-6 text-[14px] font-semibold text-limeink shadow-[0_12px_30px_-14px_rgba(95,47,180,0.55)] hover:bg-[#6d3ac9]"
          >
            Go to dashboard <ArrowRight className="h-4 w-4" />
          </Button>
        </EmptyState>
      </CheckoutShell>
    );
  }

  /* ---- checkout form ---- */

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (cardDigits.length < 12) {
      setError("Enter a valid card number (12–19 digits).");
      return;
    }
    if (!/^\d{2}\/\d{2}$/.test(cardExpiry)) {
      setError("Enter the expiry as MM/YY.");
      return;
    }
    if (cardCvc.replace(/\D/g, "").length < 3) {
      setError("Enter the 3–4 digit security code.");
      return;
    }
    setBusy(true);
    try {
      const { user: updated, payment } = await api.checkout(planId as "pro" | "scale", cycle, {
        cardName: cardName.trim() || undefined,
        cardLast4: cardDigits.slice(-4),
      });
      onUserUpdated(updated);
      setReceipt(payment);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <CheckoutShell onBack={onBack}>
      <div className="mx-auto grid w-full max-w-[980px] gap-6 lg:grid-cols-[1fr_1.1fr]">
        {/* Order summary */}
        <div className="card-float relative h-fit overflow-hidden rounded-3xl p-6">
          <BorderBeam className="rounded-3xl" duration={7} />
          <p className="mono-label">ORDER SUMMARY</p>
          <div className="mt-4 flex items-baseline justify-between">
            <div>
              <p className="text-xl font-semibold tracking-tight">{planConfig!.name} plan</p>
              <p className="mt-1 text-xs text-inkmuted">{planConfig!.tagline}</p>
            </div>
            <p className="font-mono text-sm text-inkmuted">
              {planId === user.plan ? "current" : `from ${PLANS.free.name}`}
            </p>
          </div>

          {/* cycle toggle */}
          <div className="mt-5 grid grid-cols-2 gap-2" role="group" aria-label="Billing period">
            {(["monthly", "annual"] as BillingCycle[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCycle(c)}
                aria-pressed={cycle === c}
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-left text-[13px] transition-all",
                  cycle === c
                    ? "border-goldline bg-goldsoft text-ink"
                    : "border-line2 text-inkmuted hover:border-line hover:text-ink",
                )}
              >
                <span className="block font-medium capitalize">{c}</span>
                <span className="mt-0.5 block font-mono text-[10px] text-inkfaint">
                  {c === "monthly"
                    ? `$${planConfig!.price}/mo`
                    : `$${planConfig!.priceAnnual}/mo — save 20%`}
                </span>
              </button>
            ))}
          </div>

          <ul className="mt-5 space-y-2.5 border-t border-line pt-5">
            {planConfig!.features.slice(0, 6).map((f) => (
              <li key={f} className="flex items-start gap-2.5 text-[13.5px] text-inkmuted">
                <Check className="mt-0.5 size-3.5 shrink-0 text-gold" aria-hidden />
                <span>{f}</span>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex items-center justify-between border-t border-line pt-5">
            <p className="text-sm text-inkmuted">
              Total due today {cycle === "annual" && <span className="text-xs">(12 months)</span>}
            </p>
            <p className="text-2xl font-semibold tracking-tight tabular-nums">
              ${(price).toFixed(2)}
            </p>
          </div>
          <p className="mt-2 text-right font-mono text-[9.5px] uppercase tracking-[0.18em] text-inkfaint">
            {cycle === "annual" ? "renews yearly" : "renews monthly"} — cancel anytime
          </p>
        </div>

        {/* Payment form */}
        <form onSubmit={submit} className="card-float h-fit rounded-3xl p-6">
          <p className="mono-label">PAYMENT</p>

          <div className="mt-4 rounded-lg border border-goldline bg-goldsoft px-3.5 py-2.5">
            <p className="flex items-start gap-2 text-xs leading-relaxed text-inkmuted">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 flex-none text-gold" aria-hidden />
              <span>
                <span className="font-medium text-ink">Sandbox checkout.</span> For this launch
                environment no card is charged — your subscription activates instantly so you can
                test every feature. Connect Stripe for live payments.
              </span>
            </p>
          </div>

          <div className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cc-name">Name on card</Label>
              <Input
                id="cc-name"
                placeholder="Jane Cooper"
                autoComplete="cc-name"
                className="rounded-xl border-line bg-bg2/50"
                value={cardName}
                onChange={(e) => setCardName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cc-number">Card number</Label>
              <div className="relative">
                <CreditCard className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inkfaint" />
                <Input
                  id="cc-number"
                  inputMode="numeric"
                  required
                  placeholder="4242 4242 4242 4242"
                  autoComplete="cc-number"
                  className="rounded-xl border-line bg-bg2/50 pl-9 tabular-nums"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cc-expiry">Expiry</Label>
                <Input
                  id="cc-expiry"
                  inputMode="numeric"
                  required
                  placeholder="MM/YY"
                  autoComplete="cc-exp"
                  className="rounded-xl border-line bg-bg2/50 tabular-nums"
                  value={cardExpiry}
                  onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cc-cvc">CVC</Label>
                <Input
                  id="cc-cvc"
                  inputMode="numeric"
                  required
                  placeholder="123"
                  autoComplete="cc-csc"
                  className="rounded-xl border-line bg-bg2/50 tabular-nums"
                  value={cardCvc}
                  onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, "").slice(0, 4))}
                />
              </div>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <Button
            type="submit"
            disabled={busy}
            className="mt-6 h-12 w-full rounded-full bg-lime text-[15px] font-semibold text-limeink shadow-[0_10px_28px_-12px_rgba(95,47,180,0.55)] hover:bg-lime hover:brightness-110"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
            Pay ${(price).toFixed(2)} — activate {planConfig!.name}
          </Button>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-center font-mono text-[9.5px] uppercase tracking-[0.18em] text-inkfaint">
            <Sparkles className="h-3 w-3 text-gold" aria-hidden />
            Limits unlock the moment payment completes
          </p>
        </form>
      </div>
    </CheckoutShell>
  );
}

/* ---------------- shell + shared bits ---------------- */

function CheckoutShell({ children, onBack }: { children: React.ReactNode; onBack: () => void }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-bgbg">
      <div className="bg-noise" aria-hidden />
      <header className="sticky top-0 z-50 border-b border-line bg-[rgba(10,5,20,0.72)] backdrop-blur-xl">
        <div className="mx-auto flex h-[64px] w-full max-w-[1180px] items-center justify-between px-4 sm:px-6">
          <MeridianLogo />
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-md text-sm text-inkmuted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
          >
            <ArrowLeft className="h-4 w-4" /> Back to plans
          </button>
        </div>
      </header>
      <main className="flex-1 px-4 py-8 sm:px-6 md:py-12">{children}</main>
      <footer className="pb-6 text-center font-mono text-[9.5px] uppercase tracking-[0.2em] text-inkfaint">
        Secure checkout — 256-bit encrypted — Meridian Labs
      </footer>
    </div>
  );
}

function EmptyState({
  title,
  body,
  icon,
  children,
}: {
  title: string;
  body: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="card-float mx-auto mt-10 max-w-lg rounded-3xl p-8 text-center">
      {icon && <div className="mx-auto">{icon}</div>}
      <h1 className="mt-4 text-xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-inkmuted">{body}</p>
      {children}
    </div>
  );
}
