"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function PasswordRecoveryView({ reset, token }: { reset: boolean; token: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/password-recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reset ? { action: "reset", token, password, confirmation } : { action: "request", email }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Please try again.");
      setMessage(result.message);
      setPassword("");
      setConfirmation("");
      if (reset) window.history.replaceState(null, "", "#/reset-password");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="meridian-paper grid min-h-screen place-items-center p-5">
      <section className="w-full max-w-md space-y-5 rounded-xl border bg-card p-6 sm:p-8">
        <a href="#/login" className="text-sm underline underline-offset-4">Back to sign-in</a>
        <h1 className="text-2xl font-semibold">{reset ? "Choose a new password" : "Forgot password?"}</h1>
        {message ? <p role="status">{message}</p> : reset && !token ? (
          <p role="alert">This reset link is incomplete. <a href="#/forgot-password" className="underline">Request a new link</a>.</p>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {reset ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="new-password">New password</Label>
                  <Input id="new-password" aria-describedby="reset-password-rule" type="password" autoComplete="new-password" minLength={8} maxLength={200} required
                    value={password} onChange={(event) => setPassword(event.target.value)} />
                  <p id="reset-password-rule" className="text-xs text-inkmuted">Use at least 8 characters with a letter, a number, and a special character.</p>
                  <p className="text-sm text-muted-foreground">Use at least 8 characters, including a letter and a number.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm-password">Confirm new password</Label>
                  <Input id="confirm-password" type="password" autoComplete="new-password" required maxLength={200}
                    value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="recovery-email">Account email</Label>
                <Input id="recovery-email" type="email" autoComplete="email" required
                  value={email} onChange={(event) => setEmail(event.target.value)} />
              </div>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={busy}>{busy ? "Working…" : reset ? "Update password" : "Send reset link"}</Button>
            {reset && <a href="#/forgot-password" className="block text-sm underline underline-offset-4">Request a new link</a>}
          </form>
        )}
      </section>
    </main>
  );
}
