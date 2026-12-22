import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isOwner } from "@/lib/owner";
import { healthRows } from "@/lib/provider-health";

export const dynamic = "force-dynamic";
const date = (value?: string | null) => value?.replace("T", " ").slice(0, 19) || "—";

export default async function HealthPage() {
  const request = new NextRequest("https://localhost/owner/health", { headers: await headers() });
  if (!isOwner(await getSessionUser(request))) notFound();
  const rows = await healthRows();
  return <main className="meridian-app min-h-screen bg-bgbg p-6 text-ink">
    <a className="text-sm underline" href="/owner">Owner dashboard</a>
    <h1 className="mt-5 text-2xl font-semibold">Provider health</h1>
    <p className="my-3 text-sm">Usage and failures since midnight UTC. Each retry counts as another call. Contact providers use individual account keys.</p>
    {(!process.env.RESEND_API_KEY || !(process.env.PROVIDER_ALERT_FROM || process.env.PASSWORD_RESET_FROM)) &&
      <p role="alert">Email alerts need a Resend key and a verified sender.</p>}
    <div className="overflow-auto rounded-xl border border-line bg-panel">
      <table className="w-full text-left text-sm">
        <thead><tr>{["Provider", "Key", "Calls today", "Failure rate", "Last success · UTC", "Last error · UTC", "Reported balance"].map(s =>
          <th key={s} className="whitespace-nowrap p-3">{s}</th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.name} className="border-t border-line">
          <th className="p-3">{row.name}{row.blocked && <div className="text-xs">Paused for 10 minutes</div>}</th>
          <td className="p-3">{row.key}</td><td className="p-3">{row.calls}{row.limit && " / " + row.limit}</td>
          <td className="p-3">{row.calls ? (100 * row.errors / row.calls).toFixed(1) + "%" : "—"}</td>
          <td className="p-3">{date(row.lastSuccess)}</td><td className="p-3">{row.lastError}<br/>{date(row.lastFailure)}</td>
          <td className="p-3">{row.remaining || "Not reported"}{row.balanceAt && <div className="text-xs">{date(row.balanceAt)}</div>}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </main>;
}
