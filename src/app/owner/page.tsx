"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { OwnerPilotResults } from "@/components/meridian/app/pilot-results-view";

type User = { id: string; email: string; name: string | null; company: string | null; plan: string; blockedAt: string | null; isDemo: boolean; createdAt: string;
  payments: { amount: number; provider: string; reference: string; createdAt: string }[] };
type Lead = { id: string; firstName: string; lastName: string; email: string; company: string; jobTitle: string; salesTeamSize: string | null; status: string; createdAt: string };
type Account = { id: string; plan: string; trialEndsAt: string; planExpiresAt: string | null; enterpriseBriefLimit: number | null; enterpriseCampaignLimit: number | null; enterpriseSeatLimit: number | null; users: { id: string; email: string; name: string | null }[]; usage: { briefs: number; month: string }[] };
type SalesRequest = { id: string; name: string; email: string; company: string; teamSize: number; message: string; createdAt: string };

const day = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const isNewUser = (user: User) => Date.now() - new Date(user.createdAt).getTime() < 7 * 864e5;
const box = { background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 14 } as const;

function fetchOwnerDashboard(signal?: AbortSignal) {
  const options = { cache: "no-store" as const, signal };
  return Promise.all([
    fetch("/api/admin/users", options),
    fetch("/api/admin/accounts", options),
    fetch("/api/sales-requests", options),
  ]);
}

export default function OwnerPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [salesRequests, setSalesRequests] = useState<SalesRequest[]>([]);
  const [tab, setTab] = useState<"users" | "waitlist" | "plans" | "sales" | "pilot">("users");
  const [q, setQ] = useState("");
  const [period, setPeriod] = useState<"all" | "new" | "existing">("all");
  const [state, setState] = useState<"loading" | "ok" | "denied" | "error">("loading");
  const [access, setAccess] = useState<{ canManage: boolean; ownerId?: string }>({ canManage: false });
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const readOwnerDashboard = useCallback(async ([res, accountsRes, salesRes]: Response[]) => {
    if (res.status === 401 || res.status === 404) return setState("denied");
    if (!res.ok) return setState("error");
    const data = await res.json();
    setAccess({ canManage: data.canManageAccess, ownerId: data.ownerId });
    setUsers(data.users); setLeads(data.waitlist); setState("ok");
    if (accountsRes.ok) setAccounts((await accountsRes.json()).accounts);
    if (salesRes.ok) setSalesRequests((await salesRes.json()).requests);
  }, []);
  const load = () => fetchOwnerDashboard().then(readOwnerDashboard).catch(() => setState("error"));
  useEffect(() => {
    const controller = new AbortController();
    void fetchOwnerDashboard(controller.signal).then(readOwnerDashboard).catch(() => {
      if (!controller.signal.aborted) setState("error");
    });
    return () => controller.abort();
  }, [readOwnerDashboard]);

  async function setAccountPlan(account: Account, plan: "trial" | "solo" | "team" | "enterprise" | "unlimited") {
    const expiry = plan === "trial" || plan === "unlimited" ? null : window.prompt(`Expiry date for ${plan} (YYYY-MM-DD). Activate only after payment is confirmed.`, new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
    if (plan !== "trial" && plan !== "unlimited" && !expiry) return;
    const enterpriseBriefLimit = plan === "enterprise" ? Number(window.prompt("Monthly brief limit:", "1000")) : null;
    const enterpriseCampaignLimit = plan === "enterprise" ? Number(window.prompt("Active campaign limit:", "20")) : null;
    const enterpriseSeatLimit = plan === "enterprise" ? Number(window.prompt("User limit including admin:", "5")) : null;
    const expiresAt = expiry ? new Date(`${expiry}T23:59:59.000Z`).toISOString() : null;
    setBusy(account.id);
    const res = await fetch(`/api/admin/accounts/${account.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan, expiresAt, enterpriseBriefLimit, enterpriseCampaignLimit, enterpriseSeatLimit }) });
    setBusy(null);
    if (!res.ok) return setNotice((await res.json().catch(() => ({}))).error || "Could not update plan.");
    setNotice(`${plan} plan saved for ${account.users[0]?.email || account.id}.`);
    await load();
  }

  async function setBlocked(user: User) {
    const blocked = !user.blockedAt;
    if (!window.confirm(blocked ? `Block ${user.email} and sign them out?` : `Unblock ${user.email}?`)) return;
    setBusy(user.id);
    setNotice("");
    try {
      const response = await fetch(`/api/admin/users/${user.id}/access`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ blocked }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update account access.");
      await load();
      setNotice(blocked ? "User blocked." : "User unblocked.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not update account access.");
    } finally {
      setBusy(null);
    }
  }

  const s = q.trim().toLowerCase();
  const shownUsers = useMemo(() => users.filter((u) =>
    (period === "all" || isNewUser(u) === (period === "new")) &&
    (!s || [u.email, u.name, u.company].some((v) => v?.toLowerCase().includes(s)))
  ), [users, s, period]);
  const shownLeads = useMemo(() => leads.filter((l) => !s || [l.email, l.firstName, l.lastName, l.company].some((v) => v?.toLowerCase().includes(s))), [leads, s]);
  const paid = users.filter((u) => u.plan !== "free").length;
  const week = users.filter(isNewUser).length;

  if (state !== "ok") {
    const msg = state === "loading" ? "Loading…" : state === "denied" ? "This page is only for the Meridian owner. Sign in with the owner account." : "Something went wrong loading signups.";
    return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--bgbg)", color: "var(--inkmuted)" }}>{msg}</main>;
  }

  return (
    <main style={{ minHeight: "100vh", background: "var(--bgbg)", color: "var(--ink)", padding: "32px 20px" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <a href="/#/app" className="text-sm font-semibold text-gold underline underline-offset-4">Back to workspace</a>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Owner dashboard</h1>
        <a href="/owner/health" className="text-sm text-gold underline">Provider health</a>
        {notice && <p className="mt-2 text-sm" role="status">{notice}</p>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 12, margin: "20px 0" }}>
          {[["Registered users", users.length], ["Paid", paid], ["New this week", week], ["Waitlist", leads.length]].map(([k, v]) => (
            <div key={k} style={{ ...box, padding: 16 }}><div style={{ color: "var(--inkfaint)", fontSize: 13 }}>{k}</div><div style={{ fontSize: 26, fontWeight: 600 }}>{v}</div></div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          {(["users", "waitlist", "plans", "sales", "pilot"] as const).map((t) => (
            <button key={t} type="button" aria-pressed={tab === t} onClick={() => { setTab(t); setQ(""); }} style={{ padding: "8px 14px", borderRadius: 10, border: "1px solid var(--line2)", background: tab === t ? "var(--primary)" : "transparent", color: tab === t ? "#fff" : "var(--ink)" }}>
              {t === "users" ? "All users" : t === "waitlist" ? "Waitlist" : t === "plans" ? "Account plans" : t === "pilot" ? "Pilot results" : "Sales requests"}
            </button>
          ))}
        </div>
        {tab === "pilot" && <OwnerPilotResults />}
        {tab === "plans" && <section className="grid gap-3">{accounts.map((account) => <div key={account.id} style={{ ...box, padding: 18 }}>
          <strong>{account.users.map((u) => u.email).join(", ")}</strong>
          <p className="mt-1 text-sm text-inkmuted">{account.plan} · {account.plan === "unlimited" ? "No expiry" : `expires ${day(account.plan === "trial" ? account.trialEndsAt : account.planExpiresAt || account.trialEndsAt)}`} · recent briefs {account.usage[0]?.briefs ?? 0}</p>
          <div className="mt-3 flex flex-wrap gap-2">{(["trial", "solo", "team", "enterprise", "unlimited"] as const).map((plan) => <button key={plan} type="button" disabled={busy === account.id} onClick={() => void setAccountPlan(account, plan)} className="rounded-lg border border-line2 px-3 py-1.5 text-sm disabled:opacity-50">Set {plan}</button>)}</div>
        </div>)}</section>}
        {tab === "sales" && <section className="grid gap-3">{salesRequests.map((request) => <div key={request.id} style={{ ...box, padding: 18 }}><strong>{request.name} · {request.company}</strong><p className="text-sm text-inkmuted">{request.email} · {request.teamSize} people · {day(request.createdAt)}</p><p className="mt-2 whitespace-pre-wrap">{request.message}</p></div>)}</section>}
        {(tab === "users" || tab === "waitlist") && <><h2 className="mt-5 text-xl font-semibold">{tab === "users" ? "Registered users" : "Waitlist applicants"}</h2>
        <div className="mb-4 mt-3 flex flex-wrap items-end gap-3">
          <label className="flex min-w-0 flex-1 basis-48 flex-col gap-1 text-sm font-medium">
            {tab === "users" ? "Search registered users" : "Search waitlist"}
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email, name, company" style={{ flex: 1, minWidth: 0, padding: "8px 12px", borderRadius: 10, border: "1px solid var(--line2)", background: "var(--bg2)", color: "var(--ink)" }} />
          </label>
          {tab === "users" ? (
            <label className="flex flex-col gap-1 text-sm font-medium">Joined
              <select className="rounded-lg border border-line2 bg-bg2 px-3 py-2 text-ink" value={period}
                onChange={(event) => setPeriod(event.target.value as typeof period)}>
                <option value="all">Any time</option>
                <option value="new">New this week</option>
                <option value="existing">Existing users</option>
              </select>
            </label>
          ) : <a href="/#/app/waitlist" className="pb-2 text-sm font-semibold text-gold underline underline-offset-4">Manage waitlist status</a>}
        </div>
        <div style={{ ...box, overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead><tr style={{ textAlign: "left", color: "var(--inkfaint)" }}>
              {(tab === "users" ? ["Email", "Name / company", "Joined", "Plan", "Last payment", ""] : ["Email", "Name / company", "Role", "Team size", "Joined", "Status"]).map((h) => <th key={h} style={{ padding: "12px 14px", fontWeight: 500 }}>{h}</th>)}
            </tr></thead>
            <tbody>
              {tab === "users" ? shownUsers.map((u) => (
                <tr key={u.id} style={{ borderTop: "1px solid var(--line)" }}>
                  <td style={{ padding: "12px 14px" }}>{u.email}{u.isDemo ? " (demo)" : ""}</td>
                  <td style={{ padding: "12px 14px", color: "var(--inkmuted)" }}>{[u.name, u.company].filter(Boolean).join(" · ") || "—"}</td>
                  <td style={{ padding: "12px 14px", color: "var(--inkmuted)" }}>{day(u.createdAt)}</td>
                  <td style={{ padding: "12px 14px" }}><span style={{ padding: "3px 9px", borderRadius: 99, background: u.plan === "free" ? "var(--secondary)" : "var(--goldsoft)", color: u.plan === "free" ? "var(--inkmuted)" : "var(--gold)" }}>{u.plan}</span></td>
                  <td style={{ padding: "12px 14px", color: "var(--inkmuted)" }}>{u.payments[0] ? `$${u.payments[0].amount / 100} · ${day(u.payments[0].createdAt)}` : "—"}</td>
                  <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                    {u.blockedAt && <span className="mr-2 text-sm font-medium text-destructive">Blocked</span>}
                    {access.canManage && u.id !== access.ownerId && (
                      <button type="button" disabled={busy === u.id} onClick={() => void setBlocked(u)} className="mr-2 rounded-lg border border-line2 px-3 py-1.5 text-sm disabled:opacity-50">
                        {u.blockedAt ? "Unblock" : "Block user"}
                      </button>
                    )}
                  </td>
                </tr>
              )) : shownLeads.map((l) => (
                <tr key={l.id} style={{ borderTop: "1px solid var(--line)" }}>
                  <td style={{ padding: "12px 14px" }}>{l.email}</td>
                  <td style={{ padding: "12px 14px", color: "var(--inkmuted)" }}>{l.firstName} {l.lastName} · {l.company}</td>
                  <td style={{ padding: "12px 14px", color: "var(--inkmuted)" }}>{l.jobTitle}</td>
                  <td style={{ padding: "12px 14px", color: "var(--inkmuted)" }}>{l.salesTeamSize || "—"}</td>
                  <td style={{ padding: "12px 14px", color: "var(--inkmuted)" }}>{day(l.createdAt)}</td>
                  <td style={{ padding: "12px 14px", color: "var(--inkmuted)" }}>{l.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {(tab === "users" ? shownUsers : shownLeads).length === 0 && <p style={{ padding: 20, color: "var(--inkfaint)" }}>No results.</p>}
        </div></>}
      </div>
    </main>
  );
}
