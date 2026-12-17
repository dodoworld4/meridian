"use client";
import { useEffect, useState } from "react";

type Usage = { plan: string; active: boolean; activeCampaigns: number; campaignLimit: number; briefsUsed: number; briefLimit: number };

export default function AccountPlanTab({ navigate }: { navigate: (hash: string) => void }) {
  const [usage, setUsage] = useState<Usage | null>(null);
  useEffect(() => { void fetch("/api/campaigns", { cache: "no-store" }).then(async (res) => { if (res.ok) setUsage((await res.json()).usage); }); }, []);
  return <section className="mt-4 rounded-2xl border border-line bg-panel p-6 text-ink">
    <h2 className="text-xl font-semibold">Plan and usage</h2>
    {usage ? <><p className="mt-2 capitalize">{usage.plan}{usage.active ? "" : " · expired"}</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2"><p className="rounded-lg border border-line p-4">Active campaigns <strong className="block text-2xl">{usage.activeCampaigns}/{usage.plan === "unlimited" ? "Unlimited" : usage.campaignLimit}</strong></p><p className="rounded-lg border border-line p-4">Research briefs <strong className="block text-2xl">{usage.briefsUsed}/{usage.plan === "unlimited" ? "Unlimited" : usage.briefLimit}</strong></p></div>
      <p className="mt-4 text-sm text-inkmuted">One brief researches one lead. Re-research uses another brief. Imported and discovered leads do not use briefs until researched. Monthly briefs reset without rollover. Archived campaigns do not count as active.</p>
      <p className="mt-2 text-sm text-inkmuted">At a limit or after expiry, you can still view saved campaigns and leads.</p>
    </> : <p className="mt-3 text-inkmuted">Loading usage…</p>}
    <button type="button" onClick={() => navigate("#/pricing")} className="mt-6 rounded-full bg-primary px-5 py-3 text-white">View plans</button>
  </section>;
}
