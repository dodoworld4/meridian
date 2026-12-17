"use client";
import { useState } from "react";

export default function JoinPage() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function accept() {
    setBusy(true);
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) { setMessage("Invitation link is missing its token."); setBusy(false); return; }
    const response = await fetch("/api/account-team/invites/accept", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
    const result = await response.json().catch(() => ({}));
    setMessage(response.ok ? "You have joined the team. Open your workspace." : result.error || "Could not accept this invitation. Sign in with the invited email first.");
    setBusy(false);
  }
  return <main className="grid min-h-screen place-items-center bg-bg p-6 text-ink"><div className="w-full max-w-md rounded-2xl border border-line bg-panel p-8">
    <h1 className="text-2xl font-semibold">Join a Meridian team</h1>
    <p className="mt-3 text-inkmuted">Sign in or create an account with the email address that received this invitation, then return to this link.</p>
    <div className="mt-5 flex flex-wrap gap-3"><a className="underline" href="/#/login">Sign in</a><a className="underline" href="/#/signup">Create account</a></div>
    <button type="button" onClick={accept} disabled={busy} className="mt-6 rounded-full bg-primary px-5 py-3 text-white">Accept invitation</button>
    {message && <p role="status" className="mt-4 text-sm">{message}</p>}
    <a className="mt-4 block underline" href="/#/app">Open workspace</a>
  </div></main>;
}
