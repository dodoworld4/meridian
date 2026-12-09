"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { researchOffers } from "@/lib/managed-research";

type Order = {
  id: string;
  company: string;
  email: string;
  offer: keyof typeof researchOffers;
  product: string;
  audience: string;
  reviewedAt: string | null;
};
type Campaign = { id: string; name: string };
type Prospect = { id: string; name: string; company: string | null; title: string | null; linkedinUrl: string | null; sourceUrl: string | null; evidence: string | null };
const endpoint = "/api/managed-research/review";
const field = "block w-full rounded-md border border-line bg-background p-2 text-foreground";

async function read(url: string, options?: RequestInit) {
  const response = await fetch(url, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "Request failed.");
  return body;
}

function ReviewForm({ order, campaigns, onReviewed }: { order: Order; campaigns: Campaign[]; onReviewed: () => void }) {
  const [campaignId, setCampaignId] = useState("");
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const count = researchOffers[order.offer].prospects;

  async function loadCampaign(id: string) {
    setCampaignId(id);
    setProspects([]);
    setSelected([]);
    setError("");
    if (!id) return;
    setBusy(true);
    try {
      const data = await read(endpoint + "?campaign=" + encodeURIComponent(id));
      setProspects(data.prospects);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await read(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: order.id, campaignId, paymentReference: data.get("payment") || undefined,
          confirmed: data.has("confirmed"),
          prospects: selected.map((id) => ({
            id, contactUrl: data.get("contact-" + id), email: String(data.get("email-" + id) ?? "").trim() || undefined,
            notes: data.get("notes-" + id), evidence: data.get("evidence-" + id),
            sourceUrl: data.get("source-" + id),
          })),
        }),
      });
      onReviewed();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 grid gap-4">
      <label>Campaign
        <select className={field} value={campaignId} disabled={busy} onChange={(event) => void loadCampaign(event.target.value)} required>
          <option value="">Choose a campaign</option>
          {campaigns.map((campaign) => <option key={campaign.id} value={campaign.id}>{campaign.name}</option>)}
        </select>
      </label>
      {campaignId && <p>{selected.length} of {count} prospects selected.</p>}
      {campaignId && !busy && prospects.length === 0 && <p>Add named prospects to this campaign in Meridian first.</p>}
      {prospects.map((prospect) => {
        const checked = selected.includes(prospect.id);
        return (
          <div key={prospect.id} className="rounded-lg border border-line p-3">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={checked} disabled={busy || !prospect.company || !prospect.title || (!checked && selected.length >= count)}
                onChange={() => setSelected((ids) => checked ? ids.filter((id) => id !== prospect.id) : [...ids, prospect.id])} />
              {[prospect.name, prospect.title, prospect.company].filter(Boolean).join(" · ")}
            </label>
            {checked && (
              <div className="mt-3 grid gap-3">
                <label>Public contact route (professional profile or contact page)
                  <input className={field} name={"contact-" + prospect.id} type="url" defaultValue={prospect.linkedinUrl ?? ""} required maxLength={2000} />
                </label>
                <label>Publicly verified work email (optional)
                  <input className={field} name={"email-" + prospect.id} type="email" maxLength={254} />
                </label>
                <label>Fit and buying signal, clearly marked if inferred
                  <textarea className={field} name={"notes-" + prospect.id} required minLength={10} maxLength={1500} />
                </label>
                <label>Evidence from the source
                  <textarea className={field} name={"evidence-" + prospect.id} defaultValue={prospect.evidence ?? ""} required minLength={10} maxLength={1500} />
                </label>
                <label>Public source URL
                  <input className={field} name={"source-" + prospect.id} type="url" defaultValue={prospect.sourceUrl ?? ""} required maxLength={2000} />
                </label>
              </div>
            )}
          </div>
        );
      })}
      {selected.length === count && <>
        {order.offer === "pilot" && <label>Confirmed payment reference<input className={field} name="payment" required maxLength={120} /></label>}
        <label className="flex items-start gap-2">
          <input type="checkbox" name="confirmed" required className="mt-1" />
          I verified each person’s current role, contact route, any work email, and supporting evidence.
        </label>
        <button className="w-fit rounded-md bg-[#7c4dd0] px-4 py-2 text-white disabled:opacity-60" disabled={busy}>Approve and prepare CSV</button>
      </>}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export default function ManagedResearchQueue() {
  const [data, setData] = useState<{ orders: Order[]; campaigns: Campaign[] }>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    read(endpoint).then((result) => { if (active) setData(result); })
      .catch((err: Error) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, []);

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <Link href="/" className="underline">Back to Meridian</Link>
      <h1 className="font-serif text-4xl">Managed research requests</h1>
      {error && <p role="alert">{error} This queue is available to the designated Meridian operator.</p>}
      {!data && !error && <p role="status">Loading requests…</p>}
      {data && data.orders.length === 0 && <p>No research requests yet.</p>}
      {data && data.orders.map((order) => (
        <article className="space-y-3 rounded-xl border border-line p-5" key={order.id}>
          <h2 className="text-xl">{order.company} · {researchOffers[order.offer].name}</h2>
          <p className="break-words">{order.email} · <span className="font-mono text-xs">{order.id}</span></p>
          <p className="whitespace-pre-wrap break-words"><strong>Product</strong> {order.product}</p>
          <p className="whitespace-pre-wrap break-words"><strong>Target people</strong> {order.audience}</p>
          {order.reviewedAt ? (
            <p><a className="underline" href={endpoint + "?report=" + order.id}>Download reviewed CSV</a> for manual delivery to the requester.</p>
          ) : (
            <ReviewForm order={order} campaigns={data.campaigns} onReviewed={() => {
              setData((previous) => previous && {
                ...previous,
                orders: previous.orders.map((entry) => entry.id === order.id ? { ...entry, reviewedAt: new Date().toISOString() } : entry),
              });
            }} />
          )}
        </article>
      ))}
    </main>
  );
}
