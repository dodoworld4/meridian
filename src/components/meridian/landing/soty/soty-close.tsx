"use client";

import { CHATGPT_SETUP_PATH } from "@/lib/chatgpt-connector";

/*
 * Meridian close — pricing (hairline cards, one royal featured),
 * FAQ (minimal accordion), final CTA (waitlist wired to /api/waitlist)
 * and the footer: a quiet structured grid that closes on a giant
 * serif wordmark — the maison signature.
 */

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { LogoMark } from "./soty-nav";
import { FooterWordmark } from "./soty-footer-wordmark";
import { Magnetic, MaskReveal, Reveal, RotatingCircle } from "./soty-fx";

/* ------------------------------------------------------------------ */
/* Pricing                                                             */
/* ------------------------------------------------------------------ */

export function SotyPricing({ onNavigate }: {
  onNavigate?: (v: "signup" | "login") => void;
}) {
  const router = useRouter();
  const [seats, setSeats] = useState(1);
  const [briefs, setBriefs] = useState(150);
  const [campaigns, setCampaigns] = useState(2);
  const fit = seats > 3 || briefs > 750 || campaigns > 10 ? "Enterprise"
    : seats > 1 || briefs > 200 || campaigns > 3 ? "Team" : "Solo";
  const [salesOpen, setSalesOpen] = useState(false);
  const sales = useRef<HTMLFormElement>(null);
  function showSales() {
    setSalesOpen(true);
    requestAnimationFrame(() => {
      sales.current?.querySelector("input")?.focus({ preventScroll: true });
      sales.current?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    });
  }
  const [salesState, setSalesState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const cards = [
    { name: "Trial", price: "Free", detail: "7 days", features: ["1 user", "1 active campaign", "20 research briefs"] },
    { name: "Solo", price: "$29", detail: "/ month", features: ["1 user", "3 active campaigns", "200 briefs per month"] },
    { name: "Team", price: "$79", detail: "/ month", features: ["3 users including admin", "10 active campaigns", "750 shared briefs per month"] },
    { name: "Enterprise", price: "Custom", detail: "", features: ["Custom users, campaigns and briefs", "Account level controls", "Contact sales for terms"] },
  ];
  async function submitSales(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSalesState("sending");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/sales-requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: form.get("name"), email: form.get("email"), company: form.get("company"), teamSize: Number(form.get("teamSize")), message: form.get("message") }) }).catch(() => null);
    setSalesState(response?.ok ? "done" : "error");
  }
  return (
    <section id="pricing" aria-label="Pricing" className="soty border-y border-line px-5 py-20 text-[var(--soty-paper)] sm:px-8">
      <div className="mx-auto max-w-6xl">
        <h2 className="soty-display text-5xl">Which plan fits your team?</h2>
        <p className="mt-4 max-w-2xl text-inkmuted">Researching a lead uses one brief each time. Imports and discovery are free. Unused monthly briefs expire at reset.</p>
        <div className="plan-picker" role="group" aria-label="Estimate your monthly plan">
          <label>Users
            <select aria-label="Users" value={seats} onChange={event => setSeats(Number(event.target.value))}>
              {[1, 2, 3, 4].map(value => <option key={value} value={value}>{value === 4 ? "4+" : value}</option>)}
            </select>
          </label>
          <label>Active campaigns
            <select aria-label="Active campaigns" value={campaigns} onChange={event => setCampaigns(Number(event.target.value))}>
              <option value={2}>1 to 3</option><option value={10}>4 to 10</option><option value={11}>11+</option>
            </select>
          </label>
          <label>Monthly briefs <strong>{briefs > 750 ? "750+" : briefs}</strong>
            <input type="range" min={25} max={775} step={25} value={briefs} aria-label="Monthly briefs"
              aria-valuetext={briefs > 750 ? "More than 750" : String(briefs)} onChange={event => setBriefs(Number(event.target.value))} />
          </label>
          <output aria-live="polite">Suggested paid plan<strong key={fit} className="tour-scene">{fit}</strong></output>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => <div key={card.name} data-fit={fit === card.name} className="plan-card flex flex-col rounded-3xl border border-line bg-panel p-6">
            <h3 className="flex items-center justify-between text-xl font-semibold">{card.name}{fit === card.name && <Check size={20} aria-hidden />}</h3>
            <p className="mt-5 text-4xl font-semibold">{card.price}<span className="ml-1 text-base font-normal text-inkmuted">{card.detail}</span></p>
            <ul className="mt-7 flex-1 space-y-3">{card.features.map((feature) => <li key={feature} className="flex gap-2 text-sm text-inkmuted"><Check className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />{feature}</li>)}</ul>
            <button onClick={() => card.name === "Enterprise" ? showSales() : onNavigate ? onNavigate("signup") : router.push("/#/signup")} className="soty-btn-royal mt-8 rounded-full px-5 py-3">{card.name === "Enterprise" ? "Contact sales" : card.name === "Trial" ? "Start free trial" : "Get started"}</button>
          </div>)}
        </div>
        <p className="mt-5 text-sm text-inkmuted">No payment is collected at signup. Paid plans are activated by Meridian after payment.</p>
        {salesOpen && <form ref={sales} onSubmit={submitSales} className="tour-scene mt-8 grid gap-3 rounded-3xl border border-line bg-panel p-6 sm:grid-cols-2">
          <h3 className="sm:col-span-2 text-xl font-semibold">Contact sales</h3>
          <input name="name" required minLength={2} maxLength={100} placeholder="Name" aria-label="Name" className="rounded-lg border border-line bg-bg2 p-3 text-ink" />
          <input name="email" required type="email" placeholder="Work email" aria-label="Work email" className="rounded-lg border border-line bg-bg2 p-3 text-ink" />
          <input name="company" required minLength={2} maxLength={150} placeholder="Company" aria-label="Company" className="rounded-lg border border-line bg-bg2 p-3 text-ink" />
          <input name="teamSize" required type="number" min={1} placeholder="Team size" aria-label="Team size" className="rounded-lg border border-line bg-bg2 p-3 text-ink" />
          <textarea name="message" required minLength={10} maxLength={2000} placeholder="What are you looking for?" aria-label="Message" className="rounded-lg border border-line bg-bg2 p-3 text-ink sm:col-span-2" />
          <button type="submit" disabled={salesState === "sending"} className="soty-btn-royal rounded-full px-5 py-3">Send request</button>
          {salesState === "done" && <p role="status">Thanks. We received your request.</p>}
          {salesState === "error" && <p role="alert">Could not send your request. Please try again.</p>}
        </form>}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */

const FAQS: Array<{ q: string; a: string }> = [
  {
    q: "How is this different from a data provider like Apollo or Lusha?",
    a: "Bring contacts from Apollo, Lusha or a spreadsheet. Meridian helps you decide who to contact first, review public evidence and prepare a personal opener.",
  },
  {
    q: "What does \u201Cpublicly visible email\u201D actually mean?",
    a: "Web-sourced prospects may include a work email published on a public company or professional page. Email availability varies by prospect.",
  },
  {
    q: "Can I open a workspace before paid activation?",
    a: "Yes. Create a workspace without a card and try the campaign workflow.",
  },
  {
    q: "How accurate is the AI research?",
    a: "Every brief is grounded in live web results, and the sources are shown. Assumptions are flagged rather than guessed — trigger events are marked for verification before you reach out, so a rep never walks in on a stale claim.",
  },
  {
    q: "What makes the emails different from templates?",
    a: "Six rotating personalization frameworks — trigger-led, pain-mirror, insight-led, peer-proof, question-led and observation. The framework is chosen per lead and the first line always mirrors an observable trigger, so two leads in the same campaign never get the same email.",
  },
  {
    q: "Can I use my existing lead lists?",
    a: "Yes. Import CSV or Excel files into a campaign, check the mapped fields and choose who to research. Imports do not use research briefs.",
  },
  {
    q: "Can my whole team use it?",
    a: "Meridian includes team workspace features for sharing campaigns, briefs and playbooks.",
  },
  {
    q: "Can I work from ChatGPT?",
    a: "Connect Meridian to ChatGPT to work with campaigns, prospects, research briefs and saved email drafts. Sent mail and replies require a separate mailbox connection to Meridian.",
  },
];

function FaqItem({ q, a, defaultOpen = false }: { q: string; a: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-[var(--soty-line-d)]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="group flex w-full items-center justify-between gap-6 py-6 text-left"
      >
        <span className="soty-grotesk text-[16.5px] font-medium tracking-[-0.01em] text-[var(--soty-paper)] md:text-[18px]">{q}</span>
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full border border-[var(--soty-line-d)] text-[15px] transition-all duration-300",
            open ? "rotate-45 border-[var(--soty-royal)] bg-[var(--soty-royal)] text-[var(--soty-acid-ink)]" : "text-[var(--soty-mut)] group-hover:border-[rgba(198,180,234,0.5)]"
          )}
          aria-hidden
        >
          +
        </span>
      </button>
      <div
        className="grid transition-[grid-template-rows] duration-400 ease-out"
        style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
      >
        <div className="overflow-hidden">
          <p className="soty-grotesk max-w-[760px] pb-7 text-[14.5px] leading-relaxed text-[var(--soty-mut)]">
            {a}
          </p>
        </div>
      </div>
    </div>
  );
}

export function SotyFaq() {
  return (
    <section
      id="faq"
      className="soty pb-24 text-[var(--soty-paper)] md:pb-36"
      aria-label="Frequently asked questions"
    >
      <div className="mx-auto max-w-[1400px] px-5 md:px-10">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.6fr]">
          <Reveal>
            <div className="lg:sticky lg:top-28">
              <p className="hud mb-8 flex items-center gap-4 text-[var(--soty-mut)]">
                <span className="inline-block h-px w-10 bg-[rgba(198,180,234,0.5)]" aria-hidden />
                FAQ
              </p>
              <MaskReveal
                className="soty-display text-[clamp(38px,4.4vw,64px)] text-[var(--soty-paper)]"
                lines={[
                  <>Asked,</>,
                  <><em className="text-[var(--soty-acid)]">answered.</em></>,
                ]}
              />
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div>
              {FAQS.map((f, i) => (
                <FaqItem key={f.q} q={f.q} a={f.a} defaultOpen={i === 0} />
              ))}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Final CTA — waitlist                                                */
/* ------------------------------------------------------------------ */

function WaitlistForm() {
  const [values, setValues] = useState({
    firstName: "",
    lastName: "",
    email: "",
    company: "",
    jobTitle: "",
    website: "",
  });
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          email: values.email.trim(),
          company: values.company.trim(),
          jobTitle: values.jobTitle.trim(),
          website: values.website.trim(),
          salesTeamSize: "",
          pipelineSource: "",
          aiPriority: "",
          meetingsTarget: "",
          notes: "",
          timeSinks: [],
          verifyHp: "",
        }),
      });
      if (res.ok) {
        setStatus("success");
        setMessage("You're on the list — we'll be in touch.");
        return;
      }
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      setStatus("error");
      setMessage(
        res.status === 429
          ? "Too many requests right now — try again in a minute."
          : data?.error || "Something went wrong. Please try again."
      );
      timer.current = setTimeout(() => setStatus("idle"), 5000);
    } catch {
      setStatus("error");
      setMessage("We couldn't reach the server. Check your connection and try again.");
      timer.current = setTimeout(() => setStatus("idle"), 5000);
    }
  };

  const fieldCls =
    "soty-grotesk h-14 w-full border border-[var(--soty-line-d)] bg-[rgba(241,234,246,0.03)] px-5 text-[14px] text-[var(--soty-paper)] placeholder:text-[var(--soty-mut)] focus:border-[rgba(198,180,234,0.6)] focus:outline-none transition-colors";

  if (status === "success") {
    return (
      <div className="border border-[rgba(198,180,234,0.45)] bg-[rgba(95,47,180,0.12)] px-8 py-7">
        <p className="hud flex items-center gap-2.5 text-[var(--soty-acid)]">
          <span className="soty-blip inline-block size-1.5 rounded-full bg-[var(--soty-acid)] align-middle" aria-hidden />
          On the list
        </p>
        <p className="soty-grotesk mt-3 text-[16px] text-[var(--soty-paper)]">{message}</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="w-full">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="soty-wl-first" className="sr-only">First name</label>
          <input id="soty-wl-first" required minLength={2} value={values.firstName} onChange={set("firstName")} placeholder="First name" className={fieldCls} />
        </div>
        <div>
          <label htmlFor="soty-wl-last" className="sr-only">Last name</label>
          <input id="soty-wl-last" required minLength={2} value={values.lastName} onChange={set("lastName")} placeholder="Last name" className={fieldCls} />
        </div>
        <div>
          <label htmlFor="soty-wl-email" className="sr-only">Work email</label>
          <input id="soty-wl-email" type="email" required value={values.email} onChange={set("email")} placeholder="Work email" className={fieldCls} />
        </div>
        <div>
          <label htmlFor="soty-wl-company" className="sr-only">Company</label>
          <input id="soty-wl-company" required value={values.company} onChange={set("company")} placeholder="Company" className={fieldCls} />
        </div>
        <div>
          <label htmlFor="soty-wl-title" className="sr-only">Job title</label>
          <input id="soty-wl-title" required value={values.jobTitle} onChange={set("jobTitle")} placeholder="Job title" className={fieldCls} />
        </div>
        <div>
          <label htmlFor="soty-wl-site" className="sr-only">Company website</label>
          <input id="soty-wl-site" required minLength={3} value={values.website} onChange={set("website")} placeholder="Company website" className={fieldCls} />
        </div>
      </div>
      <button
        type="submit"
        disabled={status === "sending"}
        className="soty-btn-royal hud mt-4 h-14 w-full disabled:opacity-60"
      >
        {status === "sending" ? "Sending…" : "Join the list"}
      </button>
      {status === "error" && (
        <p className="hud mt-3 text-[rgba(255,140,120,0.9)]">{message}</p>
      )}
    </form>
  );
}

export function SotyCta({ onNavigate }: { onNavigate: (v: "signup" | "app") => void }) {
  return (
    <section
      id="waitlist"
      className="soty relative overflow-hidden bg-panel py-28 text-[var(--soty-paper)] md:py-40"
      aria-label="Get started with Meridian"
    >
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden
        style={{
          background:
            "radial-gradient(50% 46% at 82% 30%, rgba(124,77,208,0.14), transparent 72%), radial-gradient(40% 40% at 8% 88%, rgba(69,33,126,0.16), transparent 72%)",
        }}
      />
      <div className="relative z-10 mx-auto max-w-[1400px] px-5 md:px-10">
        <div className="grid items-center gap-16 lg:grid-cols-[1.5fr_1fr]">
          <div>
            <Reveal>
              <p className="hud mb-8 flex items-center gap-3 text-[var(--soty-acid)]">
                <span className="soty-blip inline-block size-1.5 rounded-full bg-[var(--soty-acid)] align-middle" aria-hidden />
                Sign up in 30 seconds — no credit card
              </p>
              <MaskReveal
                className="soty-display text-[clamp(52px,7.4vw,124px)]"
                lines={[<>Start <em className="text-[var(--soty-acid)]">closing.</em></>]}
              />
              <p className="soty-grotesk mt-8 max-w-[520px] text-[15.5px] leading-relaxed text-inkmuted">
                Describe your ICP once and watch the first researched, intent-based
                campaign build itself. Free plan included — upgrade only when your
                volume outgrows it.
              </p>
              <div className="mt-10">
                <Magnetic>
                  <button
                    type="button"
                    onClick={() => onNavigate("signup")}
                    className="soty-btn-royal flex h-14 items-center gap-3 rounded-full px-8 text-[15px] font-medium"
                  >
                    Create free account
                    <ArrowUpRight className="size-4" aria-hidden />
                  </button>
                </Magnetic>
              </div>
              <div className="mt-12 max-w-[560px]">
                <p className="hud mb-5 flex items-center gap-3 text-inkmuted">
                  <span className="inline-block h-px w-8 bg-[rgba(198,180,234,0.5)]" aria-hidden />
                  Or — join the early-access list
                </p>
                <WaitlistForm />
                <p className="hud mt-3 text-inkmuted">
                  Limited cohorts each month — we email you when yours opens
                </p>
              </div>
            </Reveal>
          </div>

          {/* circular action */}
          <Reveal delay={150}>
            <div className="flex justify-center lg:justify-end">
              <RotatingCircle text="START FREE · NO CARD · ">
                <button
                  type="button"
                  onClick={() => onNavigate("signup")}
                  className="flex size-40 items-center justify-center rounded-full border border-[rgba(198,180,234,0.5)] bg-[rgba(95,47,180,0.16)] transition-all duration-500 hover:scale-105 hover:bg-[var(--soty-royal)] md:size-48"
                >
                  <span className="soty-wordmark text-[13px] text-[var(--soty-acid-ink)]">
                    Enter
                  </span>
                </button>
              </RotatingCircle>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Footer                                                              */
/* ------------------------------------------------------------------ */

type FooterTarget = "pricing" | "signup" | "login" | "app" | { anchor: string } | { href: string } | null;

const FOOTER_COLS: Array<{ title: string; links: Array<{ label: string; target: FooterTarget }> }> = [
  {
    title: "Product",
    links: [
      { label: "The flow", target: { anchor: "#flow" } },
      { label: "Workspace demo", target: { anchor: "#inside-meridian" } },
      { label: "Product overview", target: { href: "/research/product" } },
      { label: "Pricing", target: "pricing" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Research method", target: { href: "/research/method" } },
      { label: "Help", target: { href: "/research/faq" } },
      { label: "Security", target: { href: "/security" } },
    ],
  },
  {
    title: "Get started",
    links: [
      { label: "Free 3-prospect sample", target: { href: "/research/managed#managed-research" } },
      { label: "Create account", target: "signup" },
      { label: "Log in", target: "login" },
      { label: "Try live research", target: { anchor: "#hero-live-search" } },
    ],
  },
];

export function SotyFooter({ onNavigate }: { onNavigate: (v: "pricing" | "signup" | "login" | "app") => void }) {
  const follow = (target: FooterTarget) => {
    if (!target) return;
    if (typeof target === "string") {
      onNavigate(target);
      return;
    }
    if ("href" in target) { window.location.assign(target.href); return; }
    document.querySelector(target.anchor)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <footer className="soty relative overflow-hidden border-t border-[var(--soty-line-d)] pb-10 pt-20 text-[var(--soty-paper)]">
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[40%]"
        aria-hidden
        style={{
          background:
            "radial-gradient(60% 90% at 50% 115%, rgba(95,47,180,0.14), transparent 72%)",
        }}
      />
      <div className="relative z-10 mx-auto max-w-[1400px] px-5 md:px-10">
        <div className="grid gap-12 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <div className="flex items-center gap-3">
              <LogoMark className="size-7" />
              <span className="soty-wordmark text-[13px] text-[var(--soty-paper)]">Meridian</span>
            </div>
            <p className="soty-grotesk mt-5 max-w-[320px] text-[14px] leading-relaxed text-[var(--soty-mut)]">
              The AI workforce between finding a prospect and booking the meeting.
              Built for teams who&apos;d rather sell than research.
            </p>
            <a href={CHATGPT_SETUP_PATH} className="soty-grotesk mt-5 inline-block text-[14px] text-[var(--soty-paper)]/85 underline-offset-4 hover:underline">
              Connect ChatGPT
            </a>
          </div>
          {FOOTER_COLS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="hud mb-5 text-[var(--soty-mut)]">{col.title}</p>
              <ul className="space-y-3">
                {col.links.map((link) =>
                  link.target ? (
                    <li key={link.label}>
                      <button
                        type="button"
                        onClick={() => follow(link.target)}
                        className="soty-grotesk text-[14px] text-[var(--soty-paper)]/85 transition-colors hover:text-[var(--soty-acid)]"
                      >
                        {link.label}
                      </button>
                    </li>
                  ) : (
                    <li key={link.label} className="flex items-center gap-2.5">
                      <span
                        title="Coming soon"
                        className="soty-grotesk cursor-default text-[14px] text-[var(--soty-paper)]/35"
                      >
                        {link.label}
                      </span>
                      <span
                        className="hud rounded-full border border-[var(--soty-line-d)] px-2 py-0.5 text-[9px] leading-none text-[var(--soty-mut)]"
                        aria-label="Coming soon"
                      >
                        Soon
                      </span>
                    </li>
                  )
                )}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--soty-line-d)] pt-6">
          <p className="hud text-[var(--soty-mut)]">© 2026 Meridian Labs. All rights reserved.</p>
          <div className="flex gap-6">
            <a href="/privacy" className="hud text-[var(--soty-paper)] hover:underline">Privacy Policy</a>
            <a href="/terms" className="hud text-[var(--soty-paper)] hover:underline">Terms of Service</a>
          </div>
        </div>

        {/* the maison signature — atoms that assemble, scatter and rebuild */}
        <div className="mt-14">
          <FooterWordmark text="Meridian." />
        </div>
      </div>
    </footer>
  );
}
