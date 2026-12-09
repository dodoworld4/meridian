"use client";

import { Button } from "@/components/ui/button";
import { MeridianLogo } from "@/components/meridian/landing/logo";
import type { BillingCycle, UserDto } from "@/lib/client-api";
import { PLANS } from "@/lib/plans";

interface CheckoutViewProps {
  plan: string | null;
  cycle: BillingCycle;
  user: UserDto;
  onUserUpdated: (user: UserDto) => void;
  onDone: (user: UserDto) => void;
  onBack: () => void;
}

export default function CheckoutView({ user, onDone, onBack }: CheckoutViewProps) {
  const plan = PLANS.pro;
  const active = user.plan === "pro" || user.plan === "scale";

  return (
    <main className="min-h-screen bg-bgbg px-5 py-12 text-ink">
      <div className="mx-auto max-w-2xl">
        <MeridianLogo />
        <section className="glass mt-8 rounded-3xl p-6 sm:p-10">
          <h1 className="font-serif text-4xl">Meridian</h1>
          <p className="mt-4 text-2xl font-medium">USD {plan.price} / month</p>
          <p className="mt-3 text-sm text-inkmuted">
            {active ? "Your workspace already has paid access." : "Paid activation is pending. You can explore your workspace while billing is being set up."}
          </p>
          <ul className="my-6 list-disc space-y-2 pl-5 text-sm text-inkmuted">
            {plan.features.map((feature) => <li key={feature}>{feature}</li>)}
          </ul>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => onDone(user)}>Open workspace</Button>
            <Button variant="outline" onClick={onBack}>Back to pricing</Button>
          </div>
        </section>
      </div>
    </main>
  );
}
