"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import LandingPage from "@/components/meridian/landing/landing-page";
import { MeridianLogo } from "@/components/meridian/landing/logo";
import type { AppRoute } from "@/components/meridian/app/app-view";
import { api, type BillingCycle, type UserDto } from "@/lib/client-api";
import { CHATGPT_AUTHORIZE_PATH } from "@/lib/chatgpt-connector";
import { useToast } from "@/hooks/use-toast";

function RouteLoading() {
  return <div className="grid min-h-screen place-items-center" role="status">Loading Meridian…</div>;
}

const PricingPage = dynamic(() => import("@/components/meridian/landing/pricing-page"), { loading: RouteLoading });
const PasswordRecoveryView = dynamic(() => import("@/components/meridian/auth/password-recovery-view"), { loading: RouteLoading });
const AuthView = dynamic(() => import("@/components/meridian/auth/auth-view"), { loading: RouteLoading });
const CheckoutView = dynamic(() => import("@/components/meridian/checkout/checkout-view"), { loading: RouteLoading });
const BookingPageView = dynamic(() => import("@/components/meridian/booking/booking-page-view"), { loading: RouteLoading });
const AppView = dynamic(() => import("@/components/meridian/app/app-view"), { loading: RouteLoading });

type Route =
  | { view: "landing" }
  | { view: "pricing" }
  | { view: "login" }
  | { view: "recovery"; reset: boolean; token: string }
  | { view: "signup"; planIntent: string | null }
  | { view: "checkout"; plan: string | null; cycle: BillingCycle }
  | { view: "app"; appRoute: AppRoute; campaignId: string | null }
  | { view: "book"; campaignId: string };

function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, "");
  const [path, query] = clean.split("?");
  const params = new URLSearchParams(query || "");

  if (path === "" || path === "top") return { view: "landing" };
  if (path === "pricing") return { view: "pricing" };
  if (path === "forgot-password" || path === "reset-password") {
    return { view: "recovery", reset: path === "reset-password", token: params.get("token") ?? "" };
  }
  if (path === "login") return { view: "login" };
  if (path === "signup") return { view: "signup", planIntent: params.get("plan") };
  if (path === "checkout") {
    const cycle = params.get("cycle") === "annual" ? "annual" : "monthly";
    return { view: "checkout", plan: params.get("plan"), cycle };
  }
  /* Public prospect-facing booking link: #/book/<campaignId> */
  const bookMatch = path.match(/^book\/([A-Za-z0-9]+)$/);
  if (bookMatch) return { view: "book", campaignId: bookMatch[1] };
  if (path.startsWith("app")) {
    const rest = path.slice(3).replace(/^\//, "");
    if (rest === "" || rest.startsWith("?")) return { view: "app", appRoute: "overview", campaignId: null };
    if (rest === "prospects") return { view: "app", appRoute: "prospects", campaignId: null };
    if (rest === "campaigns") return { view: "app", appRoute: "campaigns", campaignId: null };
    if (rest === "new") return { view: "app", appRoute: "new", campaignId: null };
    if (rest === "command") return { view: "app", appRoute: "command", campaignId: null };
    if (rest === "playbooks") return { view: "app", appRoute: "playbooks", campaignId: null };
    if (rest === "crm") return { view: "app", appRoute: "crm", campaignId: null };
    if (rest === "waitlist") return { view: "app", appRoute: "waitlist", campaignId: null };
    if (rest === "memory") return { view: "app", appRoute: "memory", campaignId: null };
    if (rest === "integrations") return { view: "app", appRoute: "integrations", campaignId: null };
    if (rest === "settings" || rest.startsWith("settings?")) return { view: "app", appRoute: "settings", campaignId: null };
    const meetingMatch = rest.match(/^meeting\/([A-Za-z0-9]+)$/);
    if (meetingMatch) return { view: "app", appRoute: "meeting", campaignId: meetingMatch[1] };
    const campaignMatch = rest.match(/^campaigns\/([A-Za-z0-9]+)/);
    if (campaignMatch) return { view: "app", appRoute: "campaign", campaignId: campaignMatch[1] };
    return { view: "app", appRoute: "overview", campaignId: null };
  }
  return { view: "landing" };
}

export default function MeridianRoot() {
  const { toast } = useToast();
  const [booting, setBooting] = useState(true);
  const [route, setRoute] = useState<Route>({ view: "landing" });
  const [user, setUser] = useState<UserDto | null>(null);

  useEffect(() => {
    const apply = () => setRoute(parseHash(window.location.hash));
    apply();
    window.addEventListener("hashchange", apply);
    api
      .me()
      .then(({ user }) => {
        setUser(user);
        // If already authed and hash points at a protected app route, allow it
        const current = parseHash(window.location.hash);
        if (!user && current.view === "app" && current.appRoute !== "integrations") {
          window.location.hash = "#/login";
        }
      })
      .catch(() => undefined)
      .finally(() => setBooting(false));
    return () => window.removeEventListener("hashchange", apply);
  }, []);

  const navigate = useCallback((hash: string) => {
    if (window.location.hash === hash) {
      setRoute(parseHash(hash));
    } else {
      window.location.hash = hash;
    }
    window.scrollTo({ top: 0 });
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
      navigate("#/");
    }
  }, [navigate]);

  /** After auth: honor a pending plan intent, otherwise enter the app. */
  const handleAuthed = useCallback(
    (authedUser: UserDto, opts?: { planIntent?: string | null }) => {
      setUser(authedUser);
      if (new URLSearchParams(window.location.search).get("connect") === "chatgpt") {
        window.location.assign(CHATGPT_AUTHORIZE_PATH);
        return;
      }
      const current = parseHash(window.location.hash);
      if (current.view === "app" && current.appRoute === "integrations") return;
      const intent = opts?.planIntent;
      if (intent && (intent === "pro" || intent === "scale")) {
        navigate(`#/checkout?plan=${intent}`);
      } else {
        navigate("#/app");
      }
    },
    [navigate]
  );

  /** Pricing / landing plan CTA: signed-out users sign up first, then land on checkout. */
  const handleSelectPlan = useCallback(
    (planId: string) => {
      if (planId === "free") {
        navigate(user ? "#/app" : "#/signup");
        return;
      }
      if (planId !== "pro" && planId !== "scale") return;
      if (user) {
        navigate(`#/checkout?plan=${planId}`);
      } else {
        navigate(`#/signup?plan=${planId}`);
      }
    },
    [navigate, user]
  );

  /* ---------------- render ---------------- */

  if (booting) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bgbg">
        {/* Royal breath — the landing's atmosphere carried into the boot screen */}
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2"
          style={{
            background: "radial-gradient(closest-side, rgba(95,47,180,0.16), transparent 72%)",
          }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-[180px] w-[180px] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background: "radial-gradient(closest-side, rgba(139,92,246,0.18), transparent 72%)",
          }}
          aria-hidden
        />
        <div className="relative flex flex-col items-center gap-5">
          <MeridianLogo size={34} />
          <p className="mono-label flex items-center gap-2.5">
            <span className="pulse-dot size-1.5 rounded-full bg-gold" aria-hidden />
            LOADING MERIDIAN
          </p>
          <div className="h-px w-40 overflow-hidden rounded-full bg-line">
            <div className="shimmer h-full w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (route.view === "landing") {
    return (
      <LandingPage
        signedIn={Boolean(user)}
        onNavigate={(target) => {
          if (target === "pricing") navigate("#/pricing");
          else if (target === "login") navigate("#/login");
          else if (target === "signup") navigate("#/signup");
          else if (target === "app") navigate(user ? "#/app" : "#/signup");
        }}
      />
    );
  }

  if (route.view === "pricing") {
    return (
      <PricingPage
        onNavigate={(target) => {
          if (target === "home") navigate("#/");
          else if (target === "login") navigate("#/login");
          else if (target === "signup") navigate("#/signup");
          else if (target === "app") navigate(user ? "#/app" : "#/signup");
        }}
        onSelectPlan={handleSelectPlan}
        currentPlan={user?.plan || "free"}
      />
    );
  }

  if (route.view === "recovery") {
    return <PasswordRecoveryView key={route.reset ? route.token : "request"} reset={route.reset} token={route.token} />;
  }

  if (route.view === "login") {
    return (
      <AuthView
        initialTab="login"
        showPreview
        onContinuePreview={user ? () => navigate("#/app") : undefined}
        onBack={() => navigate("#/")}
        onAuthed={(u) => handleAuthed(u)}
        onSwitchTab={(tab) => navigate(tab === "signup" ? "#/signup" : "#/login")}
      />
    );
  }

  if (route.view === "signup") {
    const intent = route.planIntent && (route.planIntent === "pro" || route.planIntent === "scale") ? route.planIntent : null;
    return (
      <AuthView
        initialTab="signup"
        showPreview
        onContinuePreview={user ? () => navigate("#/app") : undefined}
        planIntent={intent}
        onBack={() => navigate("#/")}
        onAuthed={(u) => handleAuthed(u, { planIntent: intent })}
        onSwitchTab={(tab) => navigate(tab === "signup" ? "#/signup" : "#/login")}
      />
    );
  }

  if (route.view === "checkout") {
    // Checkout requires a session — signed-out visitors get the sign-in view first.
    if (!user) {
      return (
        <AuthView
          initialTab="login"
          onBack={() => navigate("#/")}
          /* Preserve the checkout intent: without it a signed-out visitor who
             clicked "Upgrade to Pro" lands on the dashboard instead of checkout. */
          onAuthed={(u) => handleAuthed(u, { planIntent: route.plan })}
          onSwitchTab={(tab) => navigate(tab === "signup" ? `#/signup?plan=${route.plan ?? ""}` : "#/login")}
        />
      );
    }
    return (
      <CheckoutView
        plan={route.plan}
        cycle={route.cycle}
        user={user}
        onUserUpdated={setUser}
        onDone={(u) => {
          setUser(u);
          toast({
            title: "You're all set",
            description: "Your new plan limits are live across the whole product.",
          });
          navigate("#/app");
        }}
        onBack={() => navigate("#/pricing")}
      />
    );
  }

  if (route.view === "book") {
    return <BookingPageView campaignId={route.campaignId} onBack={user ? () => navigate("#/app") : undefined} />;
  }

  // App routes require auth
  if (!user) {
    return (
      <AuthView
        initialTab="login"
        onBack={() => navigate("#/")}
        onAuthed={(u) => handleAuthed(u)}
        onSwitchTab={(tab) => navigate(tab === "signup" ? "#/signup" : "#/login")}
      />
    );
  }

  return (
    <AppView
      user={user}
      onUserUpdated={setUser}
      onLogout={() => void handleLogout()}
      route={route.appRoute}
      campaignId={route.campaignId}
      navigate={navigate}
    />
  );
}
