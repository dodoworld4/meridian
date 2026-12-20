"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/client-api";
import type { PilotResults } from "@/lib/campaign-intelligence";

const metrics = [["delivered", "Leads delivered"], ["qualified", "Qualified"], ["replies", "Replies"], ["meetings", "Meetings booked"]] as const;
const date = (value: string) => new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
const dateRange = (results: PilotResults) => `${date(results.startsAt)} to ${date(results.endsAt)}`;
function Totals({ results }: { results: PilotResults }) {
  return <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{metrics.map(([key, label]) => (
    <div key={key} className="rounded-xl border border-line p-3"><dt className="text-xs text-inkmuted">{label}</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{results[key]}</dd></div>
  ))}</dl>;
}

export function PilotResultsView() {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.pilotResults>> | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    api.pilotResults().then((value) => { if (active) setData(value); }).catch((err: Error) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [retry]);
  return (
    <section className="mx-auto max-w-[1080px] px-4 py-8 sm:px-8">
      <h1 className="text-2xl font-semibold tracking-tight">Pilot results</h1>
      <p className="my-3 text-sm text-inkmuted">Your first seven days. Qualified means a delivered lead was not marked Not a fit during the pilot. Replies count recorded Responded or Interested outcomes.</p>
      {error ? <div><p role="alert">{error}</p><Button variant="outline" onClick={() => { setError(""); setRetry((n) => n + 1); }}>Retry</Button></div>
        : !data ? <p role="status">Loading pilot results…</p> : <>
          <p className="text-sm text-inkmuted">{dateRange(data.results)} · {data.scope === "account" ? "Account" : "Assigned leads"}</p>
          <Totals results={data.results} />
        </>}
    </section>
  );
}

type OwnerRow = { id: string; user?: { email: string; name: string | null }; results: PilotResults };
export function OwnerPilotResults() {
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState<{ rows: OwnerRow[]; hasNext: boolean } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/admin/pilots?page=${page}`, { cache: "no-store", signal: controller.signal })
      .then(async (res) => { if (!res.ok) throw new Error("Could not load pilot results."); return res.json(); })
      .then((value) => { if (!controller.signal.aborted) setData(value); })
      .catch((err: Error) => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [page, retry]);
  const change = (direction: number) => { setData(null); setPage((value) => value + direction); };
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Pilot results</h2>
      <p className="text-sm text-inkmuted">First seven days per account. Use these totals to review any guarantee you offered.</p>
      {error ? <div><p role="alert">{error}</p><Button variant="outline" onClick={() => { setError(""); setRetry((n) => n + 1); }}>Retry</Button></div>
        : !data ? <p role="status">Loading pilot accounts…</p>
        : !data.rows.length ? <p>No pilot accounts on this page.</p>
        : data.rows.map((row) => (
          <article key={row.id} className="rounded-xl border border-line p-4">
            <h3 className="break-words font-semibold">{row.user?.name || row.user?.email || "Account"}</h3>
            {row.user?.name && <p className="break-words text-sm">{row.user.email}</p>}
            <p className="text-sm text-inkmuted">{dateRange(row.results)}</p>
            <Totals results={row.results} />
          </article>
        ))}
      <div className="flex items-center gap-2">
        <Button variant="outline" disabled={page === 1 || !data} onClick={() => change(-1)}>Previous</Button>
        <span className="tabular-nums">Page {page}</span>
        <Button variant="outline" disabled={!data?.hasNext} onClick={() => change(1)}>Next</Button>
      </div>
    </section>
  );
}
