"use client";

import { useRef, useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";

/*
 * Managed-research request form in the VoiceOS look. Posts to the
 * existing /api/managed-research endpoint (offer: "sample") and shows
 * the returned reference code when the request is accepted.
 */

const field =
  "mt-2 w-full rounded-2xl border border-[#e5e7eb] bg-white px-4 py-3 text-[15px] text-[#0a0a0a] outline-none transition-shadow placeholder:text-[#9aa0a6] focus:border-[#126FF6] focus:shadow-[0_0_0_4px_rgba(18,111,246,0.12)]";

export function ManagedForm() {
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

  if (reference) {
    return (
      <div role="status" className="vos-shadow-soft rounded-3xl bg-white p-8">
        <span className="flex size-11 items-center justify-center rounded-full bg-[#eaf3ff] text-[#126FF6]">
          <CheckCircle2 size={22} aria-hidden />
        </span>
        <h3 className="mt-4 text-[22px] font-semibold tracking-tight text-[#0a0a0a]">Request received</h3>
        <p className="mt-3 text-[15px] text-[#4b5563]">
          Reference{" "}
          <span className="break-all font-mono text-[#0a0a0a]">{reference}</span>
        </p>
        <p className="mt-3 text-[15px] text-[#4b5563]">
          We&rsquo;ll review your brief and follow up by email.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="vos-shadow-soft grid gap-5 rounded-3xl bg-white p-6 sm:p-8">
      <label className="text-[14px] font-medium text-[#374151]">
        Work email
        <input name="email" type="email" autoComplete="email" required maxLength={254} className={field} />
      </label>
      <label className="text-[14px] font-medium text-[#374151]">
        Company
        <input name="company" autoComplete="organization" required minLength={2} maxLength={120} className={field} />
      </label>
      <label className="text-[14px] font-medium text-[#374151]">
        What do you sell?
        <textarea name="product" required minLength={10} maxLength={1500} rows={2} className={field} />
      </label>
      <label className="text-[14px] font-medium text-[#374151]">
        Which people should we research?
        <textarea
          name="audience"
          placeholder="Target job titles, seniority, industries, regions and exclusions"
          required
          minLength={10}
          maxLength={1500}
          rows={3}
          className={field}
        />
      </label>
      <div hidden aria-hidden="true">
        <input name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <p className="text-[12.5px] text-[#6b7280]">
        We use these details to review and respond to your request.{" "}
        <a href="/privacy" className="underline underline-offset-2">
          Privacy Policy
        </a>
      </p>
      {error && (
        <p role="alert" className="text-[14px] text-[#dc2626]">
          {error}
        </p>
      )}
      <button
        disabled={busy}
        className="inline-flex h-12 cursor-pointer items-center justify-center rounded-full bg-[#0a0a0a] px-7 text-[15px] font-medium text-white transition-all duration-200 hover:-translate-y-px hover:shadow-[0_8px_20px_rgba(0,0,0,0.3)] disabled:cursor-wait disabled:opacity-60"
      >
        {busy ? "Submitting…" : "Request the free sample"}
      </button>
    </form>
  );
}
