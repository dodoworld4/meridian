"use client";

/*
 * Waitlist — early-access form (POST /api/waitlist). Halcyon restyle:
 * soft white card-float panel, rounded-xl panel inputs, lime chips,
 * lime submit block and lime success state.
 * All submission/validation behavior unchanged.
 */

import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, ChevronDown, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { SpotlightCard } from "./fx";
import { btnLime, focusRing, Section, SectionHeading } from "./sections";

/* ========================================================================== */
/*  Waitlist — early-access form (POST /api/waitlist)                         */
/* ========================================================================== */

const TEAM_SIZES = ["1–5", "6–20", "21–50", "51–100", "100+"];
const PIPELINE_SOURCES = [
  "SDR team",
  "Founder-led",
  "Inbound",
  "Paid",
  "Agencies",
  "Partnerships",
  "Other",
];
const AI_PRIORITIES = [
  "Find prospects",
  "Generate meetings",
  "Handle outreach",
  "Qualify leads",
  "Summarize meetings",
  "All of the above",
];
const MEETING_TARGETS = ["1–10", "11–25", "26–50", "51–100", "100+"];
const TIME_SINKS = [
  "Finding prospects",
  "Research",
  "Personalization",
  "Outreach",
  "Follow-ups",
  "Qualification",
  "Meeting notes",
  "CRM updates",
  "Other",
];

const STEPS = [
  "We review your sales motion",
  "We map where AI removes manual work",
  "You see a walkthrough built for your team",
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface WaitlistPayload {
  firstName: string;
  lastName: string;
  email: string;
  company: string;
  jobTitle: string;
  website: string;
  salesTeamSize: string;
  pipelineSource: string;
  aiPriority: string;
  meetingsTarget: string;
  notes: string;
  timeSinks: string[];
  verifyHp: string;
}

type FieldErrors = Partial<Record<keyof WaitlistPayload, string>>;

const inputBase =
  "h-11 w-full rounded-xl border bg-panel px-3.5 text-[14.5px] text-ink placeholder:text-inkfaint transition-colors duration-200 focus:bg-bgbg/60 focus:outline-none focus-visible:ring-[3px]";
const inputOk = "border-line2 focus-visible:ring-goldline/40 focus:border-goldline/70";
const inputErr = "border-destructive/60 focus:border-destructive/70 focus-visible:ring-destructive/30";
const selectBase = cn(inputBase, "appearance-none pr-9");

function FieldLabel({
  htmlFor,
  children,
  optional,
}: {
  htmlFor: string;
  children: string;
  optional?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="block text-[13px] font-medium text-ink">
      {children}
      {optional ? (
        <span className="ml-1.5 font-mono text-[9.5px] font-normal uppercase tracking-[0.14em] text-inkfaint">
          optional
        </span>
      ) : (
        <span className="ml-1 text-gold" aria-hidden>
          *
        </span>
      )}
    </label>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-[12px] leading-snug text-destructive">
      {message}
    </p>
  );
}

export function Waitlist() {
  const [values, setValues] = useState({
    firstName: "",
    lastName: "",
    email: "",
    company: "",
    jobTitle: "",
    website: "",
    salesTeamSize: "",
    pipelineSource: "",
    aiPriority: "",
    meetingsTarget: "",
    notes: "",
  });
  const [timeSinks, setTimeSinks] = useState<string[]>([]);
  const [verifyHp, setVerifyHp] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<"idle" | "submitting" | "success">("idle");
  const [formError, setFormError] = useState<string | null>(null);
  const successRef = useRef<HTMLHeadingElement>(null);

  const set = (key: keyof typeof values) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const v = e.target.value;
    setValues((prev) => ({ ...prev, [key]: v }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  };

  const toggleSink = (sink: string) => {
    setTimeSinks((prev) => (prev.includes(sink) ? prev.filter((s) => s !== sink) : [...prev, sink]));
  };

  useEffect(() => {
    if (status === "success") successRef.current?.focus();
  }, [status]);

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    if (!values.firstName.trim()) next.firstName = "Please enter your first name.";
    if (!values.lastName.trim()) next.lastName = "Please enter your last name.";
    if (!values.email.trim()) next.email = "Please enter your work email.";
    else if (!EMAIL_RE.test(values.email.trim()))
      next.email = "Please enter a valid work email address.";
    if (!values.company.trim()) next.company = "Please enter your company name.";
    if (!values.jobTitle.trim()) next.jobTitle = "Please enter your job title.";
    if (!values.website.trim()) next.website = "Please enter your company website.";
    else if (/\s/.test(values.website.trim()))
      next.website = "Enter a valid domain, e.g. acme.com.";
    return next;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const nextErrors = validate();
    setErrors(nextErrors);
    const firstError = (Object.keys(nextErrors) as Array<keyof FieldErrors>).find(
      (k) => nextErrors[k],
    );
    if (firstError) {
      const el = document.getElementById(`wl-${firstError}`);
      el?.focus();
      return;
    }

    // Honeypot filled — almost certainly a bot. Pretend success, drop silently.
    if (verifyHp.trim()) {
      setStatus("success");
      return;
    }

    setStatus("submitting");
    const payload: WaitlistPayload = {
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      email: values.email.trim(),
      company: values.company.trim(),
      jobTitle: values.jobTitle.trim(),
      website: values.website.trim(),
      salesTeamSize: values.salesTeamSize,
      pipelineSource: values.pipelineSource,
      aiPriority: values.aiPriority,
      meetingsTarget: values.meetingsTarget,
      notes: values.notes.trim(),
      timeSinks,
      verifyHp,
    };

    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      let data: unknown = null;
      try {
        data = await res.json();
      } catch {
        // non-JSON response — fall through to generic handling
      }

      if (res.ok) {
        setStatus("success");
        return;
      }

      const message =
        res.status === 429
          ? "Too many requests right now — please try again in a minute."
          : data && typeof data === "object" && "error" in data && typeof (data as { error?: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Something went wrong while sending your request. Please try again in a moment.";
      setFormError(message);
      setStatus("idle");
    } catch {
      setFormError(
        "We couldn't reach the server. Check your connection and try again — your answers are kept.",
      );
      setStatus("idle");
    }
  }

  const chipClass = (active: boolean) =>
    cn(
      "inline-flex min-h-[44px] items-center rounded-full border px-4 text-[13px] font-medium transition-all duration-200 active:translate-y-px",
      focusRing,
      active
        ? "border-lime/60 bg-limesoft text-limeink"
        : "border-line2 bg-panel/70 text-inkmuted hover:border-lime/60 hover:text-ink",
    );

  return (
    <Section id="waitlist">
      <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
        {/* copy column */}
        <div>
          <SectionHeading
            align="left"
            eyebrow="Early access"
            index="14"
            title={
              <>
                See what your AI outbound motion{" "}
                <span className="text-ghost">could run</span>
                <span className="dot-mint">.</span>
              </>
            }
            lead="Tell us about your sales motion. We'll show you where AI removes manual work and where it creates more pipeline."
          />
          <ol className="mt-9 flex flex-col">
            {STEPS.map((step, i) => (
              <motion.li
                key={step}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.15 + i * 0.1, duration: 0.5 }}
                className="flex items-center gap-4 border-b border-line py-4 last:border-b-0"
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-goldline/60 bg-goldsoft font-mono text-[11px] font-semibold text-gold">
                  {i + 1}
                </span>
                <span className="text-[14.5px] text-inkmuted">{step}</span>
              </motion.li>
            ))}
          </ol>
          <p className="mt-7 font-mono text-[9.5px] uppercase tracking-[0.22em] text-inkfaint">
            Early access — onboarding founding B2B revenue teams
          </p>
        </div>

        {/* form column */}
        <motion.div
          initial={{ opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          {status === "success" ? (
            <SpotlightCard className="relative overflow-hidden rounded-3xl border border-lime/40 bg-limesoft px-6 py-12 text-center md:px-10">
              <span
                className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-lime/80 to-transparent"
                aria-hidden
              />
              <span className="relative z-10 mx-auto flex size-12 items-center justify-center rounded-full border border-lime bg-lime text-limeink shadow-[0_16px_40px_-14px_rgba(150,189,47,0.55)]">
                <CheckCircle2 className="size-5" aria-hidden />
              </span>
              <p className="relative z-10 mt-6 font-mono text-[10px] uppercase tracking-[0.22em] text-gold">
                Early access request received
              </p>
              <h3
                ref={successRef}
                tabIndex={-1}
                className={cn(
                  "relative z-10 mt-3 text-[26px] font-semibold tracking-[-0.02em] text-ink md:text-[30px]",
                  "outline-none",
                )}
              >
                You&rsquo;re on the list.
              </h3>
              <p className="relative z-10 mx-auto mt-3 max-w-[420px] text-[14.5px] leading-relaxed text-inkmuted">
                We&rsquo;ll review your sales motion and reach out when your cohort opens with a
                walkthrough built for your team.
              </p>
              <p className="relative z-10 mt-8 border-t border-lime/30 pt-5 font-mono text-[9.5px] uppercase tracking-[0.2em] text-inkfaint">
                Early access — onboarding founding B2B revenue teams
              </p>
            </SpotlightCard>
          ) : (
            <SpotlightCard className="card-float relative rounded-3xl p-6 md:p-8">
              <form
                noValidate
                onSubmit={handleSubmit}
                aria-busy={status === "submitting"}
                className="relative z-10"
              >
                {/* honeypot — hidden from humans, bots love filling everything */}
                <input
                  type="text"
                  name="verify_hp"
                  value={verifyHp}
                  onChange={(e) => setVerifyHp(e.target.value)}
                  className="sr-only"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                />

                <div className="grid gap-4 md:grid-cols-2">
                  {/* name */}
                  <div className="flex flex-col gap-1.5">
                    <FieldLabel htmlFor="wl-firstName">First name</FieldLabel>
                    <input
                      id="wl-firstName"
                      type="text"
                      autoComplete="given-name"
                      placeholder="Jane"
                      value={values.firstName}
                      onChange={set("firstName")}
                      aria-invalid={Boolean(errors.firstName)}
                      aria-describedby={errors.firstName ? "wl-firstName-error" : undefined}
                      className={cn(inputBase, errors.firstName ? inputErr : inputOk)}
                    />
                    <FieldError id="wl-firstName-error" message={errors.firstName} />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <FieldLabel htmlFor="wl-lastName">Last name</FieldLabel>
                    <input
                      id="wl-lastName"
                      type="text"
                      autoComplete="family-name"
                      placeholder="Cooper"
                      value={values.lastName}
                      onChange={set("lastName")}
                      aria-invalid={Boolean(errors.lastName)}
                      aria-describedby={errors.lastName ? "wl-lastName-error" : undefined}
                      className={cn(inputBase, errors.lastName ? inputErr : inputOk)}
                    />
                    <FieldError id="wl-lastName-error" message={errors.lastName} />
                  </div>

                  {/* email */}
                  <div className="flex flex-col gap-1.5 md:col-span-2">
                    <FieldLabel htmlFor="wl-email">Work email</FieldLabel>
                    <input
                      id="wl-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="jane@acme.com"
                      value={values.email}
                      onChange={set("email")}
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={errors.email ? "wl-email-error" : undefined}
                      className={cn(inputBase, errors.email ? inputErr : inputOk)}
                    />
                    <FieldError id="wl-email-error" message={errors.email} />
                  </div>

                  {/* company / title */}
                  <div className="flex flex-col gap-1.5">
                    <FieldLabel htmlFor="wl-company">Company</FieldLabel>
                    <input
                      id="wl-company"
                      type="text"
                      autoComplete="organization"
                      placeholder="Acme Inc"
                      value={values.company}
                      onChange={set("company")}
                      aria-invalid={Boolean(errors.company)}
                      aria-describedby={errors.company ? "wl-company-error" : undefined}
                      className={cn(inputBase, errors.company ? inputErr : inputOk)}
                    />
                    <FieldError id="wl-company-error" message={errors.company} />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <FieldLabel htmlFor="wl-jobTitle">Job title</FieldLabel>
                    <input
                      id="wl-jobTitle"
                      type="text"
                      autoComplete="organization-title"
                      placeholder="VP Sales"
                      value={values.jobTitle}
                      onChange={set("jobTitle")}
                      aria-invalid={Boolean(errors.jobTitle)}
                      aria-describedby={errors.jobTitle ? "wl-jobTitle-error" : undefined}
                      className={cn(inputBase, errors.jobTitle ? inputErr : inputOk)}
                    />
                    <FieldError id="wl-jobTitle-error" message={errors.jobTitle} />
                  </div>

                  {/* website */}
                  <div className="flex flex-col gap-1.5 md:col-span-2">
                    <FieldLabel htmlFor="wl-website">Company website</FieldLabel>
                    <input
                      id="wl-website"
                      type="text"
                      inputMode="url"
                      autoComplete="url"
                      placeholder="acme.com"
                      value={values.website}
                      onChange={set("website")}
                      aria-invalid={Boolean(errors.website)}
                      aria-describedby={errors.website ? "wl-website-error" : undefined}
                      className={cn(inputBase, errors.website ? inputErr : inputOk)}
                    />
                    <FieldError id="wl-website-error" message={errors.website} />
                  </div>

                  {/* selects */}
                  <div className="flex flex-col gap-1.5">
                    <FieldLabel htmlFor="wl-salesTeamSize" optional>
                      Sales team size
                    </FieldLabel>
                    <div className="relative">
                      <select
                        id="wl-salesTeamSize"
                        value={values.salesTeamSize}
                        onChange={set("salesTeamSize")}
                        className={cn(selectBase, inputOk, values.salesTeamSize ? "text-ink" : "text-inkfaint")}
                      >
                        <option value="" disabled>
                          Select…
                        </option>
                        {TEAM_SIZES.map((o) => (
                          <option key={o} value={o} className="text-ink">
                            {o}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-inkfaint"
                        aria-hidden
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <FieldLabel htmlFor="wl-pipelineSource" optional>
                      Pipeline source
                    </FieldLabel>
                    <div className="relative">
                      <select
                        id="wl-pipelineSource"
                        value={values.pipelineSource}
                        onChange={set("pipelineSource")}
                        className={cn(selectBase, inputOk, values.pipelineSource ? "text-ink" : "text-inkfaint")}
                      >
                        <option value="" disabled>
                          Select…
                        </option>
                        {PIPELINE_SOURCES.map((o) => (
                          <option key={o} value={o} className="text-ink">
                            {o}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-inkfaint"
                        aria-hidden
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <FieldLabel htmlFor="wl-aiPriority" optional>
                      AI priority
                    </FieldLabel>
                    <div className="relative">
                      <select
                        id="wl-aiPriority"
                        value={values.aiPriority}
                        onChange={set("aiPriority")}
                        className={cn(selectBase, inputOk, values.aiPriority ? "text-ink" : "text-inkfaint")}
                      >
                        <option value="" disabled>
                          Select…
                        </option>
                        {AI_PRIORITIES.map((o) => (
                          <option key={o} value={o} className="text-ink">
                            {o}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-inkfaint"
                        aria-hidden
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <FieldLabel htmlFor="wl-meetingsTarget" optional>
                      Meetings per month target
                    </FieldLabel>
                    <div className="relative">
                      <select
                        id="wl-meetingsTarget"
                        value={values.meetingsTarget}
                        onChange={set("meetingsTarget")}
                        className={cn(selectBase, inputOk, values.meetingsTarget ? "text-ink" : "text-inkfaint")}
                      >
                        <option value="" disabled>
                          Select…
                        </option>
                        {MEETING_TARGETS.map((o) => (
                          <option key={o} value={o} className="text-ink">
                            {o}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-inkfaint"
                        aria-hidden
                      />
                    </div>
                  </div>

                  {/* time sinks chips */}
                  <fieldset className="flex flex-col gap-2.5 md:col-span-2">
                    <legend className="mb-1 block text-[13px] font-medium text-ink">
                      Where does your team lose the most time?
                      <span className="ml-1.5 font-mono text-[9.5px] font-normal uppercase tracking-[0.14em] text-inkfaint">
                        optional — select any
                      </span>
                    </legend>
                    <div className="flex flex-wrap gap-2" role="group">
                      {TIME_SINKS.map((sink) => {
                        const active = timeSinks.includes(sink);
                        return (
                          <button
                            key={sink}
                            type="button"
                            onClick={() => toggleSink(sink)}
                            aria-pressed={active}
                            className={chipClass(active)}
                          >
                            {sink}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  {/* notes */}
                  <div className="flex flex-col gap-1.5 md:col-span-2">
                    <FieldLabel htmlFor="wl-notes" optional>
                      Describe your current sales process or biggest bottleneck
                    </FieldLabel>
                    <textarea
                      id="wl-notes"
                      rows={4}
                      placeholder="e.g. Our two SDRs spend most of their week researching accounts and updating the CRM by hand…"
                      value={values.notes}
                      onChange={set("notes")}
                      className={cn(inputBase, inputOk, "min-h-[112px] py-2.5 leading-relaxed")}
                    />
                  </div>
                </div>

                {formError ? (
                  <p
                    role="alert"
                    className="mt-5 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-[13px] leading-relaxed text-destructive"
                  >
                    {formError}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={status === "submitting"}
                  className={cn(btnLime, "mt-6 h-12 w-full text-[15px]")}
                >
                  {status === "submitting" ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <ArrowRight className="size-4" aria-hidden />
                  )}
                  {status === "submitting" ? "Sending…" : "Request early access"}
                </button>
                <p className="mt-4 text-center font-mono text-[9.5px] uppercase tracking-[0.18em] text-inkfaint">
                  No spam. No generic pitch — a walkthrough built for your motion
                </p>
              </form>
            </SpotlightCard>
          )}
        </motion.div>
      </div>
    </Section>
  );
}
