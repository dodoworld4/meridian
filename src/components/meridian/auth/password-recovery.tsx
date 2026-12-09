"use client";

import { useEffect, useState, type FormEvent } from "react";
import { MeridianLogo } from "@/components/meridian/landing/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/client-api";

export default function PasswordRecovery({ reset = false }: { reset?: boolean }) {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!reset) return;
    const fragment = window.location.hash.slice(1);
    setToken(/^[A-Za-z0-9_-]{43}$/.test(fragment) ? fragment : "");
    if (fragment) window.history.replaceState(null, "", window.location.pathname);
  }, [reset]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (busy || (reset && !token)) return;
    if (reset && password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      if (reset && token) {
        await api.resetPassword(token, password);
        setPassword("");
        setConfirmation("");
        setMessage("Your password has changed. Log in with your new password.");
      } else {
        const result = await api.forgotPassword(email);
        setMessage(result.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-bgbg px-4 py-10">
      <div className="bg-noise" aria-hidden />
      <section className="card-float relative w-full max-w-md rounded-3xl border-line bg-panel p-6 sm:p-8">
        <MeridianLogo />
        <h1 className="mt-6 text-2xl font-semibold tracking-tight text-ink">
          {reset ? "Choose a new password" : "Forgot your password?"}
        </h1>
        {message ? (
          <p role="status" className="mt-4 text-sm text-ink">{message}</p>
        ) : reset && token === "" ? (
          <p role="alert" className="mt-4 text-sm text-ink">
            This reset link is invalid. <a href="/forgot-password" className="text-gold underline">Request a new link.</a>
          </p>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            {reset ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="new-password">New password</Label>
                  <Input id="new-password" type="password" autoComplete="new-password" required
                    minLength={8} maxLength={200} value={password} onChange={(event) => setPassword(event.target.value)} />
                  <p className="text-xs text-inkmuted">Use at least 8 characters, including a letter and a number.</p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirm-password">Confirm new password</Label>
                  <Input id="confirm-password" type="password" autoComplete="new-password" required
                    maxLength={200} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
                </div>
              </>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="reset-email">Account email</Label>
                <Input id="reset-email" type="email" autoComplete="email" required maxLength={200}
                  value={email} onChange={(event) => setEmail(event.target.value)} />
              </div>
            )}
            {error && <p role="alert" className="text-sm text-ink">{error}</p>}
            {reset && error && <a href="/forgot-password" className="block text-sm text-gold underline">Request a new link</a>}
            <Button type="submit" disabled={busy || (reset && !token)}
              className="h-11 w-full rounded-full bg-lime font-semibold text-limeink hover:bg-lime hover:brightness-110">
              {busy ? "Please wait…" : reset ? "Save new password" : "Send reset link"}
            </Button>
          </form>
        )}
        <a href="/#/login" className="mt-5 inline-block text-sm text-gold underline-offset-4 hover:underline">
          Back to log in
        </a>
      </section>
    </main>
  );
}
