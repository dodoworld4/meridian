"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  Lock,
  Mail,
  Building2,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MeridianLogo } from "@/components/meridian/landing/logo";
import ResearchPreview from "./research-preview";
import { getEntitlement } from "@/lib/entitlements";
import { api, type UserDto } from "@/lib/client-api";

export type AuthTab = "login" | "signup";

/** Official Google "G" mark — 4-color, drawn inline so it inherits no runtime deps. */
function GoogleG({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/** Friendly messages for the failure codes the OAuth callback redirects with. */
const GOOGLE_ERROR_COPY: Record<string, string> = {
  blocked: "This Meridian account is blocked. Contact the owner if you need access.",
  denied: "Google sign-in was cancelled — no permissions were granted. Try again or use email below.",
  state: "That sign-in attempt expired (or came from a stale tab). Please try again.",
  nocode: "Google didn't return an authorization code. Please try again.",
  exchange: "We couldn't exchange the authorization with Google. Please try again in a moment.",
  profile: "We couldn't read your Google profile. Please try again or use email below.",
  unverified: "Your Google account's email isn't verified yet — verify it on Google, then try again.",
  server: "Something went wrong creating your account. Please try again or use email below.",
  failed: "Google sign-in failed. Please try again or use email below.",
};

interface AuthViewProps {
  /** Which tab is active when the view mounts. */
  initialTab?: AuthTab;
  showPreview?: boolean;
  onContinuePreview?: () => void;
  /** Optional paid plan the visitor intends to buy right after signup. */
  planIntent?: string | null;
  onBack: () => void;
  onAuthed: (user: UserDto, opts?: { freshSignup?: boolean }) => void;
  /** Fired when the visitor flips tabs — lets the router sync the hash. */
  onSwitchTab?: (tab: AuthTab) => void;
}

export default function AuthView({
  initialTab = "login",
  showPreview = false,
  onContinuePreview,
  planIntent = null,
  onBack,
  onAuthed,
  onSwitchTab,
}: AuthViewProps) {
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [signupName, setSignupName] = useState("");
  const [signupCompany, setSignupCompany] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const code = new URLSearchParams(window.location.search).get("google");
    return code ? GOOGLE_ERROR_COPY[code] ?? GOOGLE_ERROR_COPY.failed : null;
  });
  const [localTab, setTab] = useState<AuthTab>(initialTab);
  const tab = onSwitchTab ? initialTab : localTab;

  /* OAuth callback failure codes arrive as ?google=<code> before the hash. */
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("google");
    if (!code) return;
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);
  }, []);

  function continueWithGoogle() {
    setError(null);
    // Full navigation — the server redirects to Google's consent screen.
    window.location.assign(new URL("/api/auth/google", window.location.origin).href);
  }

  async function submitLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { user } = await api.login(loginEmail, loginPassword);
      onAuthed(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  async function submitSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { user } = await api.signup({
        email: signupEmail,
        password: signupPassword,
        name: signupName,
        company: signupCompany,
      });
      onAuthed(user, { freshSignup: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign up failed");
    } finally {
      setBusy(false);
    }
  }

  const isSignup = tab === "signup";

  return (
    <div className="meridian-auth relative flex min-h-screen flex-col bg-[#f7f7f8] lg:grid lg:grid-cols-[1.05fr_1fr]">
      {showPreview ? (
        <div className="auth-preview relative order-last flex min-w-0 flex-col justify-center overflow-hidden border-[#e5e7eb] bg-white px-5 py-8 sm:px-10 lg:order-first lg:min-h-screen lg:border-r lg:py-12">
          <div className="relative mx-auto w-full max-w-[36rem]">
            <MeridianLogo className="mb-7 max-lg:hidden" />
            <ResearchPreview signedIn={Boolean(onContinuePreview)} onContinue={onContinuePreview ?? (() => document.getElementById(isSignup ? "signup-email" : "login-email")?.focus())} />
          </div>
        </div>
      ) : <>
      {/* Brand panel for account-only flows — calm architectural panel */}
      <div className="relative hidden overflow-hidden border-r border-[#e5e7eb] bg-white lg:flex lg:flex-col">
        <div className="relative z-10 flex flex-1 flex-col justify-between p-10">
          <MeridianLogo />
          <div className="max-w-md">
            <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#1d4ed8]">
              Meridian OS
            </p>
            <h2 className="mt-3 text-3xl font-semibold leading-[1.12] tracking-[-0.025em] text-[#111318]">
              Stop researching manually. Start calling with proof.
            </h2>
            <ul className="mt-7 space-y-3.5 text-[14px] text-[#4b5563]">
              {[
                "Describe your ICP once — Meridian structures the search plan",
                "Import CSV, Excel, Apollo or Lusha lists in seconds",
                "Source-linked briefs verify roles and buying signals",
                "Work one prioritized call queue with scripts & outcome logging",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex size-5 flex-none items-center justify-center rounded border border-[#e5e7eb] bg-[#f7f7f8]">
                    <Sparkles className="h-3 w-3 text-[#1d4ed8]" />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex items-center gap-2 text-[12px] text-[#6b7280]">
            <ShieldCheck className="h-4 w-4 flex-none text-[#047857]" />
            Your data stays yours. Every claim links to its public source.
          </div>
        </div>
      </div>

      </>}

      {/* Account form */}
      <div className="auth-entry relative z-10 flex min-w-0 flex-1 flex-col bg-[#f7f7f8] px-4 py-6 sm:px-10 sm:py-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-md text-[13px] font-medium text-[#4b5563] transition-colors hover:text-[#111318] focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Meridian
        </button>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          <div className="rounded-xl border border-[#e5e7eb] bg-white p-6 shadow-[0_1px_2px_rgba(17,19,24,0.04)] sm:p-8">
            <div className="lg:hidden">
              <MeridianLogo />
            </div>
            <h1 className="mt-5 text-[22px] font-semibold tracking-[-0.025em] text-[#111318] lg:mt-0">
              {isSignup ? "Create your workspace" : "Sign in to Meridian"}
            </h1>
            <p className="mt-1.5 text-[13.5px] text-[#6b7280]">
              {isSignup
                ? "Start free with 20 source-linked research briefs."
                : "Return to your execution queue, campaigns, and briefs."}
            </p>

            {/* Plan intent banner — visitor picked a paid plan before signing up */}
            {isSignup && planIntent && (
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                className="mt-6 rounded-xl border border-goldline bg-goldsoft p-4"
              >
                <p className="font-medium tracking-tight text-ink">
                  {getEntitlement(planIntent).name} plan selected
                </p>
                <p className="mt-1 text-xs leading-relaxed text-inkmuted">
                  Create your account, then request access to {getEntitlement(planIntent).name} — paid plans activate after Meridian confirms payment.
                </p>
              </motion.div>
            )}

            <div className="mt-7">
              {/* Google OAuth — shared by both tabs */}
              <button
                type="button"
                onClick={continueWithGoogle}
                className="flex h-10 w-full cursor-pointer items-center justify-center gap-2.5 rounded-md border border-[#d1d5db] bg-white text-[13.5px] font-medium text-[#111318] transition-colors hover:bg-[#f7f7f8] focus-visible:outline-2 focus-visible:outline-ring"
              >
                <GoogleG className="h-[18px] w-[18px]" />
                Continue with Google
              </button>

              <div className="my-5 flex items-center gap-3" aria-hidden>
                <span className="h-px flex-1 bg-line" />
                <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-inkfaint">
                  or continue with email
                </span>
                <span className="h-px flex-1 bg-line" />
              </div>

              <Tabs
                value={tab}
                onValueChange={(v) => {
                  setError(null);
                  setTab(v as AuthTab);
                  onSwitchTab?.(v as AuthTab);
                }}
              >
                <TabsList className="grid w-full grid-cols-2 rounded-full bg-bg2 p-1">
                  <TabsTrigger
                    value="login"
                    className="rounded-full data-[state=active]:bg-panel data-[state=active]:shadow-sm"
                  >
                    Log in
                  </TabsTrigger>
                  <TabsTrigger
                    value="signup"
                    className="rounded-full data-[state=active]:bg-panel data-[state=active]:shadow-sm"
                  >
                    Sign up
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="login">
                  <form onSubmit={submitLogin} className="mt-5 space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="login-email">Email</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inkfaint" />
                        <Input
                          id="login-email"
                          type="email"
                          required
                          autoComplete="email"
                          placeholder="you@company.com"
                          className="rounded-xl border-line bg-bg2/50 pl-9"
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor="login-password">Password</Label>
                          <a href="#/forgot-password" className="text-sm underline underline-offset-4">Forgot password?</a>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setTab("signup");
                            onSwitchTab?.("signup");
                          }}
                          className="hidden text-xs text-gold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring sm:block"
                        >
                          New here? Sign up free
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inkfaint" />
                        <Input
                          id="login-password"
                          type="password"
                          required
                          autoComplete="current-password"
                          placeholder="Your password"
                          className="rounded-xl border-line bg-bg2/50 pl-9"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                        />
                      </div>
                    </div>
                    <Button
                      type="submit"
                      disabled={busy}
                      className="h-11 w-full rounded-full bg-lime text-[14.5px] font-semibold text-limeink shadow-[0_10px_28px_-12px_rgba(95,47,180,0.55)] hover:bg-lime hover:brightness-110"
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowRight className="h-4 w-4" />
                      )}
                      Log in
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="signup">
                  <form onSubmit={submitSignup} className="mt-5 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="signup-name">Name</Label>
                        <Input
                          id="signup-name"
                          placeholder="Jane Cooper"
                          className="rounded-xl border-line bg-bg2/50"
                          value={signupName}
                          onChange={(e) => setSignupName(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="signup-company">Company</Label>
                        <div className="relative">
                          <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inkfaint" />
                          <Input
                            id="signup-company"
                            placeholder="Acme Inc"
                            className="rounded-xl border-line bg-bg2/50 pl-9"
                            value={signupCompany}
                            onChange={(e) => setSignupCompany(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-email">Work email</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inkfaint" />
                        <Input
                          id="signup-email"
                          type="email"
                          required
                          autoComplete="email"
                          placeholder="you@company.com"
                          className="rounded-xl border-line bg-bg2/50 pl-9"
                          value={signupEmail}
                          onChange={(e) => setSignupEmail(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="signup-password">Password</Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inkfaint" />
                        <Input
                          id="signup-password"
                          aria-describedby="signup-password-rule"
                          type="password"
                          required
                          minLength={8}
                          autoComplete="new-password"
                          placeholder="At least 8 characters"
                          className="rounded-xl border-line bg-bg2/50 pl-9"
                          value={signupPassword}
                          onChange={(e) => setSignupPassword(e.target.value)}
                        />
                      </div>
                      <p id="signup-password-rule" className="text-xs text-inkmuted">Use at least 8 characters with a letter, a number, and a special character.</p>
                    </div>
                    <Button
                      type="submit"
                      disabled={busy}
                      className="h-11 w-full rounded-full bg-lime text-[14.5px] font-semibold text-limeink shadow-[0_10px_28px_-12px_rgba(95,47,180,0.55)] hover:bg-lime hover:brightness-110"
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowRight className="h-4 w-4" />
                      )}
                      Create free account
                    </Button>
                    <p className="text-center text-xs text-inkfaint">
                      {planIntent
                        ? "Free plan starts immediately — your selected upgrade opens at checkout."
                        : "Free plan included. No credit card required — upgrade only when you need more volume."}
                    </p>
                  </form>
                </TabsContent>
              </Tabs>
            </div>

            {error && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
              >
                {error}
              </p>
            )}
            <p className="mt-5 text-center text-xs text-inkmuted">
              By creating an account, you agree to the{" "}
              <Link href="/terms" target="_blank" rel="noopener" className="text-ink underline underline-offset-4">Terms of Service</Link>{" "}
              and acknowledge the{" "}
              <Link href="/privacy" target="_blank" rel="noopener" className="text-ink underline underline-offset-4">Privacy Policy</Link>.
            </p>
          </div>
        </div>

        <p className="text-center font-mono text-[10px] uppercase tracking-wider text-inkfaint">
          © {new Date().getFullYear()} Meridian Labs — Built for teams who would rather sell than
          research
        </p>
      </div>
    </div>
  );
}
