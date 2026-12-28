"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import LandingPage from "@/components/meridian/landing/landing-page";
import type { AppRoute } from "@/components/meridian/app/app-view";
import { api, type BillingCycle, type UserDto } from "@/lib/client-api";
import { CHATGPT_AUTHORIZE_PATH } from "@/lib/chatgpt-connector";
import { readResearchHandoff } from "@/lib/research-handoff";
import { navigateHash } from "@/lib/hash-nav";
import { useToast } from "@/hooks/use-toast";

/* No loading fallbacks: route chunks swap in silently instead of
   flashing a full-screen splash (the loading screen was removed). */
const PricingPage = dynamic(() => import("@/components/meridian/landing/pricing-page"));
const PasswordRecoveryView = dynamic(() => import("@/components/meridian/auth/password-recovery-view"));
const AuthView = dynamic(() => import("@/components/meridian/auth/auth-view"));
const CheckoutView = dynamic(() => import("@/components/meridian/checkout/checkout-view"));
const BookingPageView = dynamic(() => import("@/components/meridian/booking/booking-page-view"));
const AppView = dynamic(() => import("@/components/meridian/app/app-view"));

type Route =
  | { view: "landing" }
  | { view: "pricing" }
  | { view: "login" }
  | { view: "recovery"; reset: boolean; token: string }
  | { view: "signup"; planIntent: string | null }
  | { view: "checkout"; plan: string | null; cycle: BillingCycle }
  | { view: "app"; appRoute: AppRoute; campaignId: string | null; prospectId?: string | null; prospectFromToday?: boolean; accountSite?: string | null }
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
    if (rest === "" || rest === "today" || rest === "overview") return { view: "app", appRoute: "today", campaignId: null };
    if (rest === "insights") return { view: "app", appRoute: "insights", campaignId: null };
    if (rest === "prospects") return { view: "app", appRoute: "prospects", campaignId: null, prospectId: params.get("open"), prospectFromToday: params.get("from") === "today" };
    if (rest === "accounts" || rest.startsWith("accounts?")) return { view: "app", appRoute: "accounts", campaignId: null, accountSite: params.get("site") };
    if (rest === "campaigns") return { view: "app", appRoute: "campaigns", campaignId: null };
    if (rest === "pilot") return { view: "app", appRoute: "pilot", campaignId: null };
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
    return { view: "app", appRoute: "today", campaignId: null };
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
          navigateHash("#/login");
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
      navigateHash(hash);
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
    (authedUser: UserDto, opts?: { planIntent?: string | null; freshSignup?: boolean }) => {
      setUser(authedUser);
      if (new URLSearchParams(window.location.search).get("connect") === "chatgpt") {
        window.location.assign(CHATGPT_AUTHORIZE_PATH);
        return;
      }
      const current = parseHash(window.location.hash);
      if (current.view === "app" && current.appRoute === "integrations") return;
      const intent = opts?.planIntent;
      if (intent && (intent === "solo" || intent === "team" || intent === "scale")) {
        navigate(`#/checkout?plan=${intent}`);
      } else if (opts?.freshSignup && readResearchHandoff()) {
        // Carry the free research run into New campaign instead of an empty home.
        navigate("#/app/new");
      } else {
        navigate("#/app");
      }
    },
    [navigate]
  );

  /** Pricing / landing plan CTA: signed-out users sign up first, then land on checkout. */
  const handleSelectPlan = useCallback(
    (planId: string) => {
      if (planId === "trial" || planId === "free") {
        navigate(user ? "#/app" : "#/signup");
        return;
      }
      if (planId !== "solo" && planId !== "team" && planId !== "scale") return;
      if (user) {
        navigate(`#/checkout?plan=${planId}`);
      } else {
        navigate(`#/signup?plan=${planId}`);
      }
    },
    [navigate, user]
  );

  /* ---------------- render ---------------- */

  if (route.view === "landing") {
    return (
      <LandingPage
        signedIn={Boolean(user)}
        onSelectPlan={handleSelectPlan}
        onNavigate={(target) => {
          if (target === "pricing") navigate("#/pricing");
          else if (target === "login") navigate("#/login");
          else if (target === "signup") navigate("#/signup");
          else if (target === "app") navigate(user ? "#/app" : "#/signup");
        }}
      />
    );
  }

  /* While the session check resolves, non-landing routes wait silently
     (no splash screen). The landing itself renders immediately. */
  if (booting) return null;

  if (route.view === "pricing") {
    return (
      <PricingPage
        signedIn={Boolean(user)}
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
    const intent = route.planIntent && (route.planIntent === "solo" || route.planIntent === "team" || route.planIntent === "scale") ? route.planIntent : null;
    return (
      <AuthView
        initialTab="signup"
        showPreview
        onContinuePreview={user ? () => navigate("#/app") : undefined}
        planIntent={intent}
        onBack={() => navigate("#/")}
        onAuthed={(u, opts) => handleAuthed(u, { planIntent: intent, freshSignup: opts?.freshSignup })}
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
      prospectId={route.prospectId ?? null}
      prospectFromToday={route.prospectFromToday}
      accountSite={route.accountSite ?? null}
      navigate={navigate}
    />
  );
}
