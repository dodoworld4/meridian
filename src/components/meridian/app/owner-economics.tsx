"use client";

import { useEffect, useState } from "react";

type PlanEcon = {
  plan: string; name: string; monthly: number | null; briefs: number | null; samples: number;
  p50Micros: number; p95Micros: number; avgMicros: number; revenuePerBriefMicros: number | null;
  marginAtP50: number | null; marginAtP95: number | null; allowanceAtP50: number | null; allowanceAtP95: number | null;
};
type EconResponse = {
  generatedAt: string; windowDays: number; rule: string; thresholdMicros: number;
  plans: PlanEcon[];
  totals: { briefs: number; costMicros: number; avgMicros: number; recentSamples: number };
  alerts: { accountId: string; email: string | null; plan: string; todayMicros: number; monthMicros: number; monthBriefs: number }[];
  pendingRequests: number;
};
type FunnelResponse = {
  generatedAt: string;
  events: { name: string; all: number; last30: number }[];
};

const box = { background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 14 } as const;

function usd(micros: number | null | undefined): string {
  if (micros === null || micros === undefined) return "—";
  const value = micros / 1_000_000;
  if (value === 0) return "$0";
  if (value < 0.01) return `$${value.toFixed(4)}`;
  return `$${value.toFixed(2)}`;
}

function pct(value: number | null | undefined): string {
  return value === null || value === undefined ? "—" : `${value}%`;
}

/** Ticket 6 — measured cost per brief, p50/p95 by plan, margin and allowance rule. */
export function OwnerUnitEconomics() {
  const [data, setData] = useState<EconResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/unit-economics", { cache: "no-store", signal: controller.signal })
      .then(async (res) => { if (!res.ok) throw new Error("Could not load unit economics."); return res.json() as Promise<EconResponse>; })
      .then(setData)
      .catch((err) => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load unit economics."); });
    return () => controller.abort();
  }, []);

  if (error) return <p role="alert" className="p-4 text-sm text-destructive">{error}</p>;
  if (!data) return <p role="status" className="p-4 text-sm text-inkmuted">Loading unit economics…</p>;

  return (
    <section className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ["Briefs this month", String(data.totals.briefs)],
          ["Brief cost this month", usd(data.totals.costMicros)],
          ["Avg cost per brief", usd(data.totals.avgMicros)],
          ["Pending plan requests", String(data.pendingRequests)],
        ].map(([label, value]) => (
          <div key={label} style={{ ...box, padding: 16 }}>
            <div className="text-sm text-inkmuted">{label}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
          </div>
        ))}
      </div>

      <p className="rounded-xl border border-goldline bg-goldsoft p-4 text-sm text-ink">
        <strong>Allowance rule:</strong> {data.rule} Costs are estimated from provider and model usage recorded
        per brief (last {data.windowDays} days, {data.totals.recentSamples} samples).
      </p>

      <div style={{ ...box, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ textAlign: "left", color: "var(--inkfaint)" }}>
              {["Plan", "Samples", "p50 cost", "p95 cost", "Revenue / brief", "Margin @p50", "Margin @p95", "Allowance @p50", "Current allowance", "Status"].map((h) => (
                <th key={h} style={{ padding: "12px 14px", fontWeight: 500 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.plans.map((plan) => {
              const overCap = plan.allowanceAtP50 !== null && plan.briefs !== null && plan.briefs > plan.allowanceAtP50;
              return (
                <tr key={plan.plan} style={{ borderTop: "1px solid var(--line)" }}>
                  <td style={{ padding: "12px 14px" }}>
                    <strong>{plan.name}</strong>
                    <div className="text-xs text-inkfaint">${plan.monthly} / month · {plan.briefs?.toLocaleString()} briefs</div>
                  </td>
                  <td style={{ padding: "12px 14px" }}>{plan.samples}</td>
                  <td style={{ padding: "12px 14px" }}>{usd(plan.p50Micros)}</td>
                  <td style={{ padding: "12px 14px" }}>{usd(plan.p95Micros)}</td>
                  <td style={{ padding: "12px 14px" }}>{usd(plan.revenuePerBriefMicros)}</td>
                  <td style={{ padding: "12px 14px" }}>{pct(plan.marginAtP50)}</td>
                  <td style={{ padding: "12px 14px" }}>{pct(plan.marginAtP95)}</td>
                  <td style={{ padding: "12px 14px" }}>{plan.allowanceAtP50 === null ? "—" : plan.allowanceAtP50.toLocaleString()}</td>
                  <td style={{ padding: "12px 14px" }}>{plan.briefs?.toLocaleString() ?? "Custom"}</td>
                  <td style={{ padding: "12px 14px" }}>
                    {plan.samples === 0 ? (
                      <span className="text-inkfaint">No samples yet</span>
                    ) : overCap ? (
                      <span className="font-medium text-destructive">Over cap — re-cap allowance</span>
                    ) : (
                      <span style={{ color: "var(--gold)" }}>Within rule</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{ ...box, padding: 18 }}>
        <h3 className="font-semibold">Daily cost alerts</h3>
        <p className="mt-1 text-sm text-inkmuted">
          Accounts whose brief cost today exceeded {usd(data.thresholdMicros)}.
        </p>
        {data.alerts.length === 0 ? (
          <p className="mt-3 text-sm text-inkfaint">No account over the daily cost threshold today.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {data.alerts.map((alert) => (
              <li key={alert.accountId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2">
                <span>{alert.email || alert.accountId} · {alert.plan}</span>
                <span className="tabular-nums text-destructive">Today {usd(alert.todayMicros)} · Month {usd(alert.monthMicros)} over {alert.monthBriefs} briefs</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/** Ticket 11 — one-screen funnel from recorded product events. */
export function OwnerFunnel() {
  const [data, setData] = useState<FunnelResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/funnel", { cache: "no-store", signal: controller.signal })
      .then(async (res) => { if (!res.ok) throw new Error("Could not load the funnel."); return res.json() as Promise<FunnelResponse>; })
      .then(setData)
      .catch((err) => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load the funnel."); });
    return () => controller.abort();
  }, []);

  if (error) return <p role="alert" className="p-4 text-sm text-destructive">{error}</p>;
  if (!data) return <p role="status" className="p-4 text-sm text-inkmuted">Loading funnel…</p>;

  const max = Math.max(...data.events.map((event) => event.all), 1);
  return (
    <section style={{ ...box, padding: 20 }}>
      <h3 className="font-semibold">Product funnel</h3>
      <p className="mt-1 text-sm text-inkmuted">
        Event counts recorded by the app — a count of events, not unique people. Step conversion compares each step with the step above it.
      </p>
      <ol className="mt-5 space-y-4">
        {data.events.map((event, index) => {
          const previous = index === 0 ? null : data.events[index - 1].all;
          const conversion = previous && previous > 0 ? Math.round((event.all / previous) * 100) : null;
          const width = Math.max((event.all / max) * 100, event.all > 0 ? 2 : 0);
          return (
            <li key={event.name}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="font-mono text-[13px]">{event.name}</span>
                <span className="tabular-nums text-inkmuted">
                  {event.all.toLocaleString()} all time · {event.last30.toLocaleString()} last 30 days
                  {conversion !== null && <span className="ml-2 text-gold">{conversion}% of previous</span>}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink/10">
                <div className="h-full rounded-full bg-gold" style={{ width: `${width}%` }} />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
