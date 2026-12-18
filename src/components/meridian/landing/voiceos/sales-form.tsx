"use client";

import { useState, type FormEvent } from "react";
import { Mail } from "lucide-react";

/*
 * Contact-sales form for the pricing page. Posts to the existing
 * /api/sales-requests endpoint, with a mailto fallback shown below.
 */

const field =
  "mt-2 w-full rounded-2xl border border-[#e5e7eb] bg-white px-4 py-3 text-[15px] text-[#0a0a0a] outline-none transition-shadow placeholder:text-[#9aa0a6] focus:border-[#126FF6] focus:shadow-[0_0_0_4px_rgba(18,111,246,0.12)]";

export function SalesForm() {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    const response = await fetch("/api/sales-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: data.name,
        email: data.email,
        company: data.company,
        teamSize: Number(data.teamSize),
        message: data.message,
      }),
    }).catch(() => null);
    setBusy(false);
    if (response?.ok) {
      setDone(true);
    } else {
      setError("Could not send your request. Email us instead and we will reply.");
    }
  }

  if (done) {
    return (
      <div role="status" className="vos-shadow-soft rounded-3xl bg-white p-8 text-center">
        <h3 className="text-[22px] font-semibold tracking-tight text-[#0a0a0a]">Request received</h3>
        <p className="mt-3 text-[15px] text-[#4b5563]">
          Thank you — we will review your note and reply from{" "}
          <span className="font-mono">dodoworld04@gmail.com</span>.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="vos-shadow-soft grid gap-5 rounded-3xl bg-white p-6 sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="text-[14px] font-medium text-[#374151]">
          Name
          <input name="name" required minLength={2} maxLength={100} autoComplete="name" className={field} />
        </label>
        <label className="text-[14px] font-medium text-[#374151]">
          Work email
          <input name="email" required type="email" autoComplete="email" maxLength={254} className={field} />
        </label>
        <label className="text-[14px] font-medium text-[#374151]">
          Company
          <input name="company" required minLength={2} maxLength={150} autoComplete="organization" className={field} />
        </label>
        <label className="text-[14px] font-medium text-[#374151]">
          Team size
          <input name="teamSize" required type="number" min={1} max={10000} className={field} />
        </label>
      </div>
      <label className="text-[14px] font-medium text-[#374151]">
        What are you looking for?
        <textarea name="message" required minLength={10} maxLength={2000} rows={4} className={field} />
      </label>
      {error && (
        <p role="alert" className="text-[14px] text-[#dc2626]">
          {error}{" "}
          <a href="mailto:dodoworld04@gmail.com" className="underline">
            dodoworld04@gmail.com
          </a>
        </p>
      )}
      <button
        disabled={busy}
        className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0a0a0a] px-7 text-[15px] font-medium text-white transition-all duration-200 hover:-translate-y-px hover:shadow-[0_8px_20px_rgba(0,0,0,0.3)] disabled:cursor-wait disabled:opacity-60"
      >
        <Mail size={16} aria-hidden />
        {busy ? "Sending…" : "Contact sales"}
      </button>
    </form>
  );
}
