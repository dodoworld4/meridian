"use client";

/*
 * Social proof layer (Halcyon edition): use cases and pull-quote
 * testimonials on soft white cards, plus a hairline-grid security section.
 */

import { motion } from "framer-motion";
import {
  Eye,
  FileCheck,
  Gauge,
  KeyRound,
  Lock,
  PhoneCall,
  Rocket,
  ScanLine,
  ScrollText,
  Shield,
  ShieldCheck,
  Target,
  Users,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { Rise, SpotlightCard } from "./fx";
import { Section, SectionHeading } from "./sections";

/* ========================================================================== */
/*  UseCases                                                                  */
/* ========================================================================== */

const USE_CASES: Array<{ icon: LucideIcon; title: string; copy: string }> = [
  {
    icon: Rocket,
    title: "Founders",
    copy: "Founder-led sales: stop researching at midnight and get a ranked call list every morning.",
  },
  {
    icon: Target,
    title: "Sales Leaders",
    copy: "Ramp new SDRs in days with researched lists and playbooks instead of weeks of shadowing.",
  },
  {
    icon: PhoneCall,
    title: "SDR Teams",
    copy: "Walk into every conversation with a brief — openers, icebreakers and objections already handled.",
  },
  {
    icon: Workflow,
    title: "RevOps",
    copy: "One research layer feeding your CRM instead of five disconnected tools and a hundred tabs.",
  },
];

export function UseCases() {
  return (
    <Section id="teams">
      <SectionHeading
        eyebrow="Who it's for"
        index="09"
        title={
          <>
            Built for <span className="text-ghost">revenue teams</span>
            <span className="dot-mint">.</span>
          </>
        }
        lead="Whether you sell yourself or manage the people who do, the research gets done before the day starts."
      />
      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {USE_CASES.map((u, i) => (
          <Rise key={u.title} delay={i * 100} className="h-full">
            <SpotlightCard className="card-float lift group h-full rounded-3xl p-6">
              <span className="relative z-10 inline-flex size-11 items-center justify-center rounded-xl border border-goldline/50 bg-goldsoft text-gold transition-transform duration-300 group-hover:scale-110">
                <u.icon className="size-[19px]" aria-hidden />
              </span>
              <h3 className="relative z-10 mt-5 text-[15.5px] font-semibold tracking-[-0.01em] text-ink">
                {u.title}
              </h3>
              <p className="relative z-10 mt-2 text-[13.5px] leading-relaxed text-inkmuted">
                {u.copy}
              </p>
            </SpotlightCard>
          </Rise>
        ))}
      </div>
    </Section>
  );
}

/* ========================================================================== */
/*  Testimonials — serif italic pull-quotes on paper cards                    */
/* ========================================================================== */

const TESTIMONIALS = [
  {
    initials: "MT",
    name: "Maya T.",
    title: "VP Sales at a Series B SaaS",
    quote:
      "Every SDR got back three hours a day. We stopped celebrating activity metrics and started celebrating meetings booked.",
  },
  {
    initials: "JK",
    name: "Jonas K.",
    title: "Founder of a professional-services firm",
    quote:
      "I used to research prospects at midnight. Now my ICP is described once and a prioritized call list is waiting every morning.",
  },
  {
    initials: "PD",
    name: "Priya D.",
    title: "Head of Growth, CRM startup",
    quote:
      "Ramp time went from six weeks to nine days. The pre-call brief does half the coaching for me.",
  },
];

export function Testimonials() {
  return (
    <Section id="testimonials">
      <SectionHeading
        eyebrow="Field notes"
        index="10"
        title={
          <>
            Teams stopped researching and started{" "}
            <span className="text-ghost">selling</span>
            <span className="dot-mint">.</span>
          </>
        }
      />
      <div className="mt-14 grid gap-4 md:grid-cols-3">
        {TESTIMONIALS.map((t, i) => (
          <Rise key={t.name} delay={i * 110} className="h-full">
            <SpotlightCard className="card-float relative flex h-full flex-col rounded-3xl p-7">
              <span className="relative z-10 select-none text-[42px] leading-none text-gold/50" aria-hidden>
                &ldquo;
              </span>
              <blockquote className="relative z-10 mt-2 flex-1 text-[19px] font-medium leading-[1.5] tracking-[-0.01em] text-ink">
                {t.quote}
              </blockquote>
              <figcaption className="relative z-10 mt-6 flex items-center gap-3 border-t border-line pt-5">
                <span className="flex size-10 items-center justify-center rounded-full border border-goldline/50 bg-goldsoft font-mono text-[11px] font-semibold text-gold2">
                  {t.initials}
                </span>
                <span>
                  <span className="block text-[14px] font-semibold text-ink">{t.name}</span>
                  <span className="block text-[12.5px] text-inkfaint">{t.title}</span>
                </span>
              </figcaption>
            </SpotlightCard>
          </Rise>
        ))}
      </div>
    </Section>
  );
}

/* ========================================================================== */
/*  Security — hairline grid + audit panel + stats strip                      */
/* ========================================================================== */

const SECURITY_PROTECTIONS: Array<{ icon: LucideIcon; title: string; copy: string }> = [
  {
    icon: KeyRound,
    title: "Hashed credentials",
    copy: "Passwords hashed with scrypt and a unique per-user salt, verified in constant time.",
  },
  {
    icon: Lock,
    title: "Signed sessions",
    copy: "HTTP-only cookies signed with HMAC-SHA256. Sign out everywhere and every session is revoked instantly.",
  },
  {
    icon: Gauge,
    title: "Rate limiting & lockout",
    copy: "Sliding-window limits and per-account brute-force lockout on login, signup and AI endpoints.",
  },
  {
    icon: ScanLine,
    title: "CSRF origin checks",
    copy: "Every state-changing request is verified against its origin before it executes.",
  },
  {
    icon: ScrollText,
    title: "Full audit trail",
    copy: "Every security-relevant action is logged — nothing changes silently.",
  },
  {
    icon: ShieldCheck,
    title: "Hardened headers",
    copy: "A strict Content-Security-Policy and hardened security headers on every response.",
  },
  {
    icon: FileCheck,
    title: "Strict validation",
    copy: "Schema-validated payloads and capped row counts on everything the server accepts.",
  },
  {
    icon: Users,
    title: "Data isolation",
    copy: "Campaigns and leads are scoped to your account on every single query.",
  },
];

const SECURITY_STATS = [
  {
    value: "HMAC-SHA256",
    label: "session cookies — signed, HTTP-only, revocable in one action",
  },
  {
    value: "100%",
    label: "of state-changing endpoints guarded by CSRF origin verification",
  },
  {
    value: "scrypt",
    label: "password hashing with per-user salt and constant-time comparison",
  },
  {
    value: "SOC 2-ready",
    label: "security posture — hardened headers, strict validation, full audit trail",
  },
];

export function Security() {
  return (
    <Section id="security">
      <SectionHeading
        eyebrow="Security"
        index="11"
        title={
          <>
            Enterprise-grade by <span className="text-ghost">default</span>
            <span className="dot-mint">.</span>
          </>
        }
        lead="Signed sessions, strict isolation and a complete audit trail — the controls enterprises ask about are active on every plan, from the first login."
      />

      {/* hairline grid */}
      <Rise delay={80}>
        <div className="mt-14 overflow-hidden rounded-3xl border border-line bg-line">
          <div className="grid gap-px sm:grid-cols-2 lg:grid-cols-4">
            {SECURITY_PROTECTIONS.map((p) => (
              <div key={p.title} className="bg-panel p-6 transition-colors duration-300 hover:bg-bg2">
                <span className="inline-flex size-10 items-center justify-center rounded-xl border border-goldline/50 bg-goldsoft text-gold">
                  <p.icon className="size-[17px]" aria-hidden />
                </span>
                <h3 className="mt-4 text-[14.5px] font-semibold tracking-[-0.01em] text-ink">
                  {p.title}
                </h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-inkmuted">{p.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </Rise>

      {/* audit panel */}
      <Rise delay={120}>
        <div className="relative mt-4 overflow-hidden rounded-3xl border border-goldline/40 bg-goldsoft/70 px-6 py-8 md:px-10">
          <motion.span
            className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-gold to-transparent"
            aria-hidden
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          />
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:gap-12">
            <div className="flex flex-1 items-start gap-5">
              <span className="mt-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-goldline/60 bg-panel text-gold">
                <Shield className="size-5" aria-hidden />
              </span>
              <div>
                <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-ink md:text-[22px]">
                  Your data stays <span className="text-ghost">yours</span>.
                </h3>
                <p className="mt-2 max-w-[560px] text-[14px] leading-relaxed text-inkmuted">
                  Campaigns, leads and research live inside your account only — never shared across
                  tenants and never resold. CSV exports are sanitized against formula injection.
                </p>
              </div>
            </div>
            <div className="shrink-0 lg:border-l lg:border-goldline/40 lg:pl-12">
              <p className="flex items-center gap-2.5 font-mono text-[10.5px] uppercase tracking-[0.22em] text-gold">
                <Eye className="size-4" aria-hidden />
                Audit log
              </p>
              <p className="mt-3 max-w-[340px] text-[14px] leading-relaxed text-inkmuted">
                Every security event is logged and visible to you — no black boxes.
              </p>
              <p className="mt-4 inline-flex items-center rounded-md border border-goldline/50 bg-panel/70 px-3 py-1.5 font-mono text-[11px] tracking-[0.06em] text-gold">
                Settings → Security
              </p>
            </div>
          </div>
        </div>
      </Rise>

      {/* stats strip */}
      <Rise delay={160}>
        <div className="mt-6 grid gap-x-8 gap-y-6 border-t border-line pt-7 sm:grid-cols-2 lg:grid-cols-4">
          {SECURITY_STATS.map((s) => (
            <div key={s.value}>
              <p className="font-mono text-[13px] font-medium tracking-[0.02em] text-gold">{s.value}</p>
              <p className="mt-2 text-[12.5px] leading-relaxed text-inkfaint">{s.label}</p>
            </div>
          ))}
        </div>
      </Rise>
    </Section>
  );
}
