"use client";

import { CHATGPT_SETUP_PATH } from "@/lib/chatgpt-connector";

/*
 * Meridian close — pricing (hairline cards, one royal featured),
 * FAQ (minimal accordion), final CTA (waitlist wired to /api/waitlist)
 * and the footer: a quiet structured grid that closes on a giant
 * serif wordmark — the maison signature.
 */

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { PLANS, type PlanId } from "@/lib/plans";
import { LogoMark } from "./soty-nav";
import { FooterWordmark } from "./soty-footer-wordmark";
import { Magnetic, MaskReveal, Reveal, RotatingCircle } from "./soty-fx";

/* ------------------------------------------------------------------ */
/* Pricing                                                             */
/* ------------------------------------------------------------------ */

const TIER_ORDER: PlanId[] = ["free", "pro", "scale"];

export function SotyPricing({
  onNavigate,
  onSelectPlan,
}: {
  onNavigate: (v: "signup" | "login") => void;
  onSelectPlan?: (plan: string) => void;
}) {
  const [annual, setAnnual] = useState(false);

  return (
    <section
      id="pricing"
      className="soty py-24 text-[var(--soty-paper)] md:py-36"
      aria-label="Pricing"
    >
      <div className="mx-auto max-w-[1400px] px-5 md:px-10">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-8">
            <div>
              <p className="hud mb-8 flex items-center gap-4 text-[var(--soty-mut)]">
                <span className="inline-block h-px w-10 bg-[rgba(198,180,234,0.5)]" aria-hidden />
                05 — Pricing
              </p>
              <MaskReveal
                className="soty-display text-[clamp(44px,5.4vw,88px)] text-[var(--soty-paper)]"
                lines={[<>Pay when it <em className="text-[var(--soty-acid)]">pays.</em></>]}
              />
            </div>
            <div
              role="group"
              aria-label="Billing period"
              className="flex items-center border border-[var(--soty-line-d)] p-1"
            >
              <button
                type="button"
                onClick={() => setAnnual(false)}
                aria-pressed={!annual}
                className={cn(
                  "hud rounded-full px-4 py-2 transition-all",
                  !annual ? "bg-[var(--soty-royal)] text-[var(--soty-acid-ink)]" : "text-[var(--soty-mut)]"
                )}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setAnnual(true)}
                aria-pressed={annual}
                className={cn(
                  "hud rounded-full px-4 py-2 transition-all",
                  annual ? "bg-[var(--soty-royal)] text-[var(--soty-acid-ink)]" : "text-[var(--soty-mut)]"
                )}
              >
                Annual <span className={annual ? "text-[var(--soty-acid-ink)]" : ""}>−20%</span>
              </button>
            </div>
          </div>
        </Reveal>

        <div className="mt-16 grid gap-5 lg:grid-cols-3">
          {TIER_ORDER.map((id, i) => {
            const plan = PLANS[id];
            const price = annual ? plan.priceAnnual : plan.price;
            const highlighted = plan.highlight;
            return (
              <Reveal key={id} delay={i * 100} className="h-full">
                <article
                  className={cn(
                    "relative flex h-full flex-col p-8 md:p-10",
                    highlighted
                      ? "border border-[rgba(198,180,234,0.45)] bg-[var(--soty-aubergine)] text-[var(--soty-paper)]"
                      : "soty-card-dark text-[var(--soty-paper)]"
                  )}
                >
                  {highlighted && (
                    <p className="hud absolute -top-3 left-8 bg-[var(--soty-royal)] px-3 py-1.5 text-[var(--soty-acid-ink)]">
                      Most picked
                    </p>
                  )}
                  <div className="flex items-baseline justify-between">
                    <h3 className="soty-wordmark text-[15px] text-[var(--soty-paper)]">{plan.name}</h3>
                    <p
                      className={cn(
                        "soty-display text-[42px]",
                        highlighted ? "text-[var(--soty-acid)]" : "text-[var(--soty-paper)]"
                      )}
                    >
                      ${price}
                      <span className="hud ml-1 text-[10px] text-[var(--soty-mut)]">/mo</span>
                    </p>
                  </div>
                  <p className="soty-grotesk mt-3 text-[14.5px] text-[var(--soty-mut)]">
                    {plan.tagline}
                  </p>

                  <ul className="mt-9 space-y-3.5">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-3">
                        <Check className="mt-0.5 size-4 shrink-0 text-[var(--soty-acid)]" aria-hidden />
                        <span className={cn("soty-grotesk text-[14px]", highlighted ? "text-[var(--soty-paper)]/85" : "text-[var(--soty-mut)]")}>
                          {f}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto pt-10">
                    <button
                      type="button"
                      onClick={() => {
                        if (onSelectPlan) onSelectPlan(plan.id);
                        else onNavigate("signup");
                      }}
                      className={cn(
                        "group flex w-full items-center justify-center gap-2 py-4 text-[14px] font-medium tracking-[0.01em] transition-colors",
                        highlighted
                          ? "soty-btn-royal"
                          : "border border-[var(--soty-line-d)] text-[var(--soty-paper)] hover:border-[rgba(198,180,234,0.5)] hover:bg-[rgba(95,47,180,0.12)]"
                      )}
                    >
                      {plan.id === "free" ? "Start free" : `Choose ${plan.name}`}
                      <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" aria-hidden />
                    </button>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>

        <Reveal delay={100}>
          <p className="hud mt-10 text-center text-[var(--soty-mut)]">
            All plans include public-email sourcing — we only sell what works, never lists
          </p>
        </Reveal>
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
    a: "They sell you a firehose of contacts. Meridian is the research brain on top — it sources with a strict rule (only prospects whose email is publicly visible), researches every account for live intent, and writes a different, specific email for every lead. You keep your providers via BYOK; Meridian makes them usable.",
  },
  {
    q: "What does \u201Cpublicly visible email\u201D actually mean?",
    a: "Meridian only accepts a prospect when their email address is published on the open web — directories, press pages, team pages, event speaker lists. Every sourced lead carries the verified address and the exact source site it was found on, so you can always check the trail.",
  },
  {
    q: "Is the free plan really free?",
    a: "Yes. Sign up and you get one active campaign, ten AI-sourced leads per campaign, CSV import and full research briefs on every lead — free forever, no credit card. Upgrade only when your volume outgrows it.",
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
    a: "Yes. Upload CSV or Excel and Meridian auto-maps the name and company columns, dedupes the list and runs an enrichment pass on every row before research starts.",
  },
  {
    q: "Can my whole team use it?",
    a: "Yes. Seats scale by plan — 5 on Pro and custom arrangements on Scale. Everyone shares campaigns, briefs and playbooks, so research happens once for the whole team.",
  },
  {
    q: "What happens when I upgrade?",
    a: "Your limits grow instantly — more campaigns, more leads, integrations unlock — and nothing you built changes. Campaigns, briefs and drafts carry over untouched.",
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
                06 — Questions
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
      className="soty relative overflow-hidden bg-[rgba(28,14,51,0.66)] py-28 text-[var(--soty-paper)] md:py-40"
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
              <p className="soty-grotesk mt-8 max-w-[520px] text-[15.5px] leading-relaxed text-[rgba(241,234,246,0.65)]">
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
                <p className="hud mb-5 flex items-center gap-3 text-[rgba(241,234,246,0.55)]">
                  <span className="inline-block h-px w-8 bg-[rgba(198,180,234,0.5)]" aria-hidden />
                  Or — join the early-access list
                </p>
                <WaitlistForm />
                <p className="hud mt-3 text-[rgba(241,234,246,0.5)]">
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

type FooterTarget = "pricing" | "signup" | "login" | "app" | { anchor: string } | null;

const FOOTER_COLS: Array<{ title: string; links: Array<{ label: string; target: FooterTarget }> }> = [
  {
    title: "Product",
    links: [
      { label: "The flow", target: { anchor: "#flow" } },
      { label: "Command center", target: { anchor: "#command" } },
      { label: "Sales memory", target: { anchor: "#command" } },
      { label: "Pricing", target: "pricing" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Careers", target: null },
      { label: "Manifesto", target: null },
      { label: "Security", target: null },
    ],
  },
  {
    title: "Get started",
    links: [
      { label: "Create account", target: "signup" },
      { label: "Log in", target: "login" },
      { label: "Waitlist", target: { anchor: "#waitlist" } },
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
            <p className="hud mt-8 flex items-center gap-2.5 text-[var(--soty-mut)]">
              <span className="soty-blip inline-block size-1.5 rounded-full bg-[var(--soty-acid)]" aria-hidden />
              All systems operational
            </p>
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
            <span title="Coming soon" className="hud cursor-default text-[var(--soty-mut)]">
              Privacy
            </span>
            <span title="Coming soon" className="hud cursor-default text-[var(--soty-mut)]">
              Terms
            </span>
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
