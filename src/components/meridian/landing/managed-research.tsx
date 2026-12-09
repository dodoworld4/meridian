"use client";

import { useRef, useState, type FormEvent } from "react";
import { researchOffers } from "@/lib/managed-research";

const inputClass = "mt-2 w-full rounded-lg border border-white/20 bg-black/40 px-3 py-2 text-white";

export function ManagedResearch() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const requestId = useRef<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    requestId.current ??= crypto.randomUUID();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/managed-research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, offer: "sample", id: requestId.current }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setReference(result.reference);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit your request. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="managed-research" className="scroll-mt-24 border-y border-white/10 bg-black/40 px-6 py-20 text-[#f2ede3]">
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-2">
        <div>
          <p className="mb-3 text-sm font-medium text-[#c6b4ea]">Meridian Intelligence</p>
          <h2 className="font-serif text-4xl sm:text-5xl">Managed B2B prospect research</h2>
          <p className="mt-5 max-w-lg text-white/75">
            Tell us what you sell and who you want to reach. Get a manually reviewed list of named decision-makers with their role, company, a public contact route and sourced evidence for why they fit.
          </p>
          <p className="mt-6 text-lg text-[#c6b4ea]">{researchOffers.sample.prospects} manually reviewed prospects free</p>
        </div>
        {reference ? (
          <div role="status" className="rounded-xl border border-white/15 p-6">
            <h3 className="text-xl">Request received</h3>
            <p className="mt-3">Reference <span className="break-all font-mono">{reference}</span></p>
            <p className="mt-3 text-white/75">We’ll review your brief and follow up by email.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-4 rounded-xl border border-white/15 p-5 sm:p-7">
            <label>Work email<input className={inputClass} name="email" type="email" autoComplete="email" required maxLength={254} /></label>
            <label>Company<input className={inputClass} name="company" autoComplete="organization" required minLength={2} maxLength={120} /></label>
            <label>What do you sell?<textarea className={inputClass} name="product" required minLength={10} maxLength={1500} rows={2} /></label>
            <label>Which people should we research?<textarea className={inputClass} name="audience" placeholder="Target job titles, seniority, industries, regions and exclusions" required minLength={10} maxLength={1500} rows={3} /></label>
            <div hidden aria-hidden="true"><input name="website" tabIndex={-1} autoComplete="off" /></div>
            {error && <p role="alert" className="text-sm text-red-200">{error}</p>}
            <button disabled={busy} className="rounded-full bg-[#7c4dd0] px-5 py-3 font-medium text-white disabled:opacity-60">
              {busy ? "Submitting…" : "Request the free sample"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
