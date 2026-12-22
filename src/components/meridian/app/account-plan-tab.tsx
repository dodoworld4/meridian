"use client";
import { useEffect, useState } from "react";
import { api, type PlanRequestDto } from "@/lib/client-api";
import { getEntitlement, type PlanTier } from "@/lib/entitlements";

type Usage = { plan: string; active: boolean; activeCampaigns: number; campaignLimit: number; briefsUsed: number; briefLimit: number };
type Portal = { available: boolean; plan: string; request: PlanRequestDto | null; reason: string | null };

export default function AccountPlanTab({ navigate }: { navigate: (hash: string) => void }) {
  const [usage, setUsage] = useState<Usage | null>(null);
  const [portal, setPortal] = useState<Portal | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    void fetch("/api/campaigns", { cache: "no-store" }).then(async (res) => { if (res.ok) setUsage((await res.json()).usage); }).catch(() => undefined);
    void api.billingPortal().then(setPortal).catch(() => undefined);
  }, []);

  const unlimited = usage?.plan === "unlimited";
  const tier = usage && usage.plan !== "unlimited" ? getEntitlement(usage.plan as PlanTier) : null;

  async function openPortal() {
    if (!portal?.available) return;
    setNotice("");
    try {
      const response = await fetch("/api/billing/portal", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const data = await resJson(response);
      if (data?.url) window.location.assign(data.url);
      else setNotice(data?.error || "Could not open the billing portal.");
    } catch {
      setNotice("Could not open the billing portal.");
    }
  }

  return <section className="mt-4 rounded-2xl border border-line bg-panel p-6 text-ink">
    <h2 className="text-xl font-semibold">Plan and billing</h2>
    {usage ? <>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <p className="text-lg font-medium capitalize">{usage.plan === "trial" ? "Free trial" : usage.plan}{unlimited ? "" : usage.active ? "" : " · expired"}</p>
        {tier && tier.monthly !== null && (
          <span className="rounded-full border border-line2 px-2.5 py-0.5 font-mono text-[11px] text-inkmuted">
            ${tier.monthly} / month
          </span>
        )}
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <p className="rounded-lg border border-line p-4">
          Briefs this month
          <strong className="block text-2xl tabular-nums">
            {unlimited ? "Unlimited" : `${usage.briefsUsed} / ${usage.briefLimit}`}
          </strong>
          <span className="mt-1 block text-sm text-inkmuted">
            {unlimited ? "Unlimited briefs this month" : `${usage.briefsUsed} of ${usage.briefLimit} briefs this month`}
          </span>
        </p>
        <p className="rounded-lg border border-line p-4">
          Active campaigns
          <strong className="block text-2xl tabular-nums">{usage.activeCampaigns}/{usage.campaignLimit >= 999 ? "Unlimited" : usage.campaignLimit}</strong>
        </p>
      </div>
      <p className="mt-4 text-sm text-inkmuted">One brief covers one researched lead. Re-research uses another brief. Imports and discovery use none, and monthly briefs reset without rollover.</p>
      <p className="mt-2 text-sm text-inkmuted">At a brief limit or after expiry, you can still view saved campaigns and leads.</p>
    </> : <p className="mt-3 text-inkmuted">Loading usage…</p>}

    {portal?.request?.status === "pending" && (
      <p role="status" className="mt-4 rounded-xl border border-goldline bg-goldsoft p-4 text-sm text-ink">
        Access request pending: <strong className="capitalize">{portal.request.plan}</strong> ({portal.request.cycle}) — submitted {new Date(portal.request.createdAt).toLocaleDateString()}. Meridian activates paid plans after payment is confirmed.
      </p>
    )}
    {notice && <p role="alert" className="mt-3 text-sm text-destructive">{notice}</p>}

    <div className="mt-6 flex flex-wrap gap-2">
      <button type="button" onClick={() => navigate("#/pricing")} className="rounded-full bg-primary px-5 py-3 text-white">
        {portal?.request?.status === "pending" ? "View plans" : "Request a plan"}
      </button>
      <button
        type="button"
        onClick={() => void openPortal()}
        disabled={!portal?.available}
        title={portal?.reason ?? undefined}
        className="rounded-full border border-line2 px-5 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
      >
        Manage billing
      </button>
    </div>
    {portal && !portal.available && <p className="mt-2 text-xs text-inkmuted">{portal.reason}</p>}
  </section>;
}

async function resJson(response: Response): Promise<{ url?: string; error?: string } | null> {
  try { return await response.json(); } catch { return null; }
}
