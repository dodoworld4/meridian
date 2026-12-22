import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { researchNavigation } from "@/lib/research-navigation";
import { pageMetadata } from "@/lib/site";
import { DashboardPreview } from "@/components/meridian/landing/dashboard-preview";
import { VosSiteNav, VosSiteFooter, VosPageHero } from "@/components/meridian/landing/voiceos/site-chrome";
import { MethodExplorer } from "@/components/meridian/landing/voiceos/method-explorer";
import { SalesForm } from "@/components/meridian/landing/voiceos/sales-form";
import { ManagedForm } from "@/components/meridian/landing/voiceos/managed-form";
import HashScroll from "@/components/meridian/landing/voiceos/hash-scroll";

/* Each page carries its own accent color — set as --page-accent on the
   page wrapper and picked up by the chrome, CTAs and section highlights. */
const pages = {
  product: {
    accent: "#126FF6",
    title: "Decide who to contact next",
    description: "Build a prospect list, inspect the evidence behind each recommendation, and work your next actions in Meridian.",
    sections: [
      ["Define the people you want to reach", "Create a campaign with the roles, seniority, industries, regions and company characteristics that matter. Import a CSV or Excel list, bring prospects from connected providers, or use web discovery. Set your ICP once and Meridian ranks your best-fit companies and contacts on your Home page — scored by fit and buying signals."],
      ["Work from a shared prospect list", "Search people by name, role or company across campaigns. Open a research brief, inspect its sources, add people to your watchlist and update pipeline status. Team members see the same list and split the queue by assignment."],
      ["Prepare the first conversation", "Use campaign research to understand fit and timing, then review the suggested conversation starters before reaching out. Every claim in the brief links to the public source it came from, and a draft first email explains why you are reaching out. Follow progress in the CRM."],
    ],
    capabilities: [
      ["ICP ranking on Home", "Best-fit companies and contacts, ordered by fit score and live buying signals."],
      ["Research briefs", "One page per prospect: fit, timing, conversation starters — each claim source-linked."],
      ["Draft first email", "A personal opener written from the brief. You review and send it; nothing is auto-sent."],
      ["Shared workspace", "Campaigns, lead assignment and pipeline status for the whole pod on Team plans."],
    ],
    facts: ["20 free briefs in the trial", "100% sourced claims", "0 auto-sent emails", "Ranked by fit + signals"],
  },
  managed: {
    accent: "#0E9F6E",
    title: "Get named prospects researched for you",
    description: "Share your ideal buyer. Meridian Intelligence delivers a manually reviewed set of people your team can contact.",
    sections: [
      ["Who you will get", "Each row includes a named person, current role, company and a public contact route. A work email is included when the reviewer can verify it publicly."],
      ["Why they made the list", "The report explains the person's fit and includes source links and evidence. The reviewer marks inferred buying signals separately from observed facts."],
      ["How delivery works", "Send a brief below. For an automatic sample of up to three people, use the homepage. This form requests manual review. Meridian reviews the results and sends the CSV by email."],
    ],
    details: [
      ["What is in the delivered CSV", ["Named person and current role", "Company and industry", "Public contact route — work email when publicly verified", "Fit explanation with source links", "Buying signals marked observed or inferred", "Suggested opener with assumptions flagged"]],
      ["What we never do", ["Never use scraped private data — public sources only", "Never send emails on your behalf — you make contact", "Never pad a list with unverified names", "Never deliver without a human review pass"]],
    ],
  },
  method: {
    accent: "#7C5CFC",
    title: "From a buyer brief to a contact list",
    description: "The same research process supports your Meridian campaigns and the managed service.",
    sections: [
      ["Specify the buyer and their business", "Start with job functions and seniority. Add the markets, industries and company sizes you sell to, plus exclusions and any signals worth prioritizing."],
      ["Find the person and check the evidence", "Confirm the current role and company using public sources. Identify a professional profile or contact page. Keep the source link next to the claim it supports."],
      ["Review fit, timing and outreach", "Treat a factor such as a new job opening or expansion as evidence. Explain what it might mean for the sales conversation and flag inferences. Review the brief before updating the CRM or delivering the CSV."],
    ],
    details: [
      ["Verified before a name ships", ["Current role and employer, checked against the source", "A public contact route — profile or contact page", "Every claim carries the link it came from", "Signals labeled observed fact vs. inference"]],
      ["Where signals come from", ["Hiring activity and open roles", "Funding announcements and expansions", "Leadership changes — new leaders buy earliest", "Public commitments: content, launches, hiring plans"]],
    ],
  },
  pricing: {
    accent: "#4F46E5",
    title: "Plans for your research workflow",
    description: "Start with a seven day trial or choose a plan for your individual or shared workspace.",
    sections: [
      ["Research briefs", "One brief covers one lead. Researching the same lead again uses another brief. Imports and discovery do not consume briefs."],
      ["Shared workspaces", "Team and Enterprise accounts can share campaigns and assign leads. Members can update their assigned leads and log activity."],
      ["Plan activation", "Meridian activates paid plans after payment is confirmed. Existing campaigns remain viewable when a plan expires."],
    ],
    details: [
      ["Billing notes", ["Monthly and annual billing available — annual gets 2 months free", "Prices in USD, per workspace", "Upgrade or cancel at any time", "Briefs reset monthly and do not roll over"]],
      ["What every plan includes", ["Source-linked research briefs", "ICP ranking scored by fit and buying signals", "Draft first email per prospect", "Import from CSV, Excel, Apollo or Lusha"]],
    ],
  },
  faq: {
    accent: "#D97706",
    title: "Questions about Meridian",
    description: "What to expect from the workspace and the managed prospect research service.",
    sections: [
      ["What counts as one prospect?", "One named person with a current role and company matching the brief. Different people at the same company may be included when each fits your buyer criteria."],
      ["Does every prospect have an email address?", "Every reviewed row includes a public contact route. A work email is included when publicly verified."],
      ["How do I receive my sample?", "Submit your brief. Meridian reviews it and follows up using the email address on your request."],
      ["Can I research my own list?", "Yes. Create an account, start a campaign and import your list. Use the Prospects workspace to inspect people across campaigns, review their research and track pipeline progress."],
      ["Do you send emails for me?", "No. Meridian drafts the first email from the brief, but nothing is ever sent automatically — you review every draft and send it yourself."],
      ["Where does the data come from?", "Public sources only: company pages, professional profiles, job postings, filings and news. Every claim in a brief links to the source it came from."],
      ["What is a buying signal?", "An observed public event that suggests timing — hiring sprees, funding, expansion, a new leader in seat. Signals are marked separately from verified facts, each with its source."],
      ["What happens when my plan expires?", "Your campaigns stay viewable. Activating a plan again restores full research and workspace features."],
    ],
  },
} as const;

const plans = [
  { name: "Trial", price: "Free", detail: "7 days", features: ["1 user", "1 active campaign", "20 research briefs"], featured: false },
  { name: "Solo", price: "$29", detail: "/ month", features: ["1 user", "3 active campaigns", "200 briefs per month"], featured: false },
  { name: "Team", price: "$79", detail: "/ month", features: ["3 users including admin", "10 active campaigns", "750 shared briefs per month"], featured: true },
  { name: "Enterprise", price: "Custom", detail: "", features: ["Custom users, campaigns and briefs", "Account level controls", "Contact sales for terms"], featured: false },
];

type PageKey = keyof typeof pages;
function isPageKey(value: string): value is PageKey {
  return Object.hasOwn(pages, value);
}

export function generateStaticParams() {
  return researchNavigation.map(({ slug }) => ({ page: slug }));
}
export async function generateMetadata({ params }: { params: Promise<{ page: string }> }): Promise<Metadata> {
  const { page } = await params;
  return isPageKey(page)
    ? pageMetadata({
      title: pages[page].title + " | Meridian",
      description: pages[page].description,
      path: "/research/" + page,
    })
    : {};
}

export default async function ResearchPage({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  if (!isPageKey(page)) notFound();
  const content = pages[page];
  const accent = content.accent;
  const label = researchNavigation.find(({ slug }) => slug === page)?.label ?? "Meridian";
  const primaryCta = page === "managed" ? { label: "Request the free sample", href: "#managed-form" } : { label: "Start free trial", href: "/#/signup" };
  const secondaryCta =
    page === "product"
      ? { label: "Open workspace", href: "/#/app/prospects" }
      : page === "managed"
        ? { label: "See how it works", href: "/research/method" }
        : page === "pricing"
          ? { label: "Contact sales", href: "#sales-form" }
          : { label: "Read the method", href: "/research/method" };

  return (
    <div
      className="vos min-h-screen bg-white"
      style={{ "--page-accent": accent } as React.CSSProperties}
    >
      <HashScroll />
      <VosSiteNav active={"/research/" + page} />

      <main>
        <VosPageHero eyebrow={label} title={content.title} description={content.description}>
          <Link
            href={primaryCta.href}
            className="inline-flex h-[52px] items-center rounded-full px-7 text-[16px] font-medium text-white transition-all duration-200 hover:-translate-y-0.5 hover:brightness-95"
            style={{ background: accent, boxShadow: `0 1px 2px ${accent}55, 0 12px 30px -8px ${accent}88` }}
          >
            {primaryCta.label}
          </Link>
          <Link
            href={secondaryCta.href}
            className="inline-flex h-[52px] items-center rounded-full bg-white px-7 text-[16px] font-medium text-[#0a0a0a] vos-shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_2px_4px_rgba(15,23,42,0.05),0_16px_36px_-12px_rgba(15,23,42,0.18)]"
          >
            {secondaryCta.label}
          </Link>
        </VosPageHero>

        {/* product: fact chips under the hero */}
        {"facts" in content && content.facts && (
          <section className="border-b border-[#f1f3f6] px-6 py-6" aria-label="Key facts">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-2.5">
              {content.facts.map((f) => (
                <span
                  key={f}
                  className="rounded-full border px-3.5 py-1.5 font-mono text-[12px] font-medium"
                  style={{ borderColor: `${accent}33`, color: accent, background: `${accent}0d` }}
                >
                  {f}
                </span>
              ))}
            </div>
          </section>
        )}

        {page === "product" && (
          <section className="vos-tour-wrap vos-panel-page px-4 py-16 sm:px-6 sm:py-20" aria-label="Interactive product demo">
            <div className="mx-auto max-w-5xl">
              <DashboardPreview />
            </div>
          </section>
        )}
        {page === "method" && <MethodExplorer />}
        {page === "pricing" && (
          <section id="plans" aria-label="Plans" className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {plans.map((plan) => (
                <div
                  key={plan.name}
                  className={`flex flex-col rounded-3xl p-7 ${
                    plan.featured
                      ? "vos-shadow-lift"
                      : "vos-shadow-soft bg-white"
                  }`}
                  style={plan.featured ? { background: `${accent}0f`, border: `1px solid ${accent}40` } : undefined}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-[16px] font-semibold text-[#0a0a0a]">{plan.name}</h3>
                    {plan.featured && (
                      <span className="rounded-full px-3 py-1 font-mono text-[11px] text-white" style={{ background: accent }}>
                        POPULAR
                      </span>
                    )}
                  </div>
                  <p className="mt-5 text-[40px] font-semibold leading-none tracking-tight text-[#0a0a0a]">
                    {plan.price}
                    {plan.detail && <span className="ml-1 text-[15px] font-normal text-[#6b7280]">{plan.detail}</span>}
                  </p>
                  <ul className="mt-6 space-y-2.5 text-[14px] leading-relaxed text-[#4b5563]">
                    {plan.features.map((f) => <li key={f}>{f}</li>)}
                  </ul>
                  <Link
                    href={plan.name === "Enterprise" ? "#sales-form" : "/#/signup"}
                    className={`mt-7 inline-flex h-11 items-center justify-center rounded-full px-5 text-[14px] font-medium transition-all duration-200 ${
                      plan.featured
                        ? "text-white hover:-translate-y-px"
                        : "border border-[#e5e7eb] text-[#0a0a0a] hover:border-[#c9ced6]"
                    }`}
                    style={plan.featured ? { background: accent, boxShadow: `0 8px 20px ${accent}59` } : undefined}
                  >
                    {plan.name === "Enterprise" ? "Talk to us" : plan.name === "Trial" ? "Start trial" : "Choose " + plan.name}
                  </Link>
                </div>
              ))}
            </div>
            <p className="mt-6 text-center font-mono text-[12px] text-[#8a94a3]">
              Monthly and annual billing available — annual gets 2 months free.
            </p>
          </section>
        )}

        {page === "faq" ? (
          <section id="faq-list" aria-label="Frequently asked questions" className="mx-auto max-w-3xl px-6 py-16 sm:py-20">
            <div className="vos-shadow-soft overflow-hidden rounded-3xl bg-white">
              {content.sections.map(([title, body]: readonly [string, string], i) => (
                <details key={title} className="group border-b border-[#f1f3f6] last:border-0">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 text-[16px] font-medium text-[#0a0a0a] transition-colors hover:bg-[#f8fafd] sm:px-8 [&::-webkit-details-marker]:hidden">
                    {title}
                    <span
                      className="flex size-7 shrink-0 items-center justify-center rounded-full transition-transform duration-200 group-open:rotate-45"
                      style={{ background: `${accent}17`, color: accent }}
                    >
                      +
                    </span>
                  </summary>
                  <p className="px-6 pb-6 text-[15px] leading-relaxed text-[#4b5563] sm:px-8">{body}</p>
                </details>
              ))}
            </div>
          </section>
        ) : (
          <section className="mx-auto max-w-6xl px-6 py-16 sm:py-20" aria-label={"About " + label}>
            <div className="grid gap-5 lg:grid-cols-3">
              {content.sections.map(([title, body]: readonly [string, string]) => (
                <article key={title} className="vos-shadow-soft rounded-3xl bg-white p-7">
                  <h2 className="text-[19px] font-semibold tracking-tight text-[#0a0a0a]">{title}</h2>
                  <p className="mt-4 text-[15px] leading-relaxed text-[#4b5563]">{body}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* product: capability cards */}
        {"capabilities" in content && content.capabilities && (
          <section className="border-t border-[#f1f3f6] bg-[#fbfcfe] px-6 py-16 sm:py-20" aria-label="Capabilities">
            <div className="mx-auto max-w-6xl">
              <h2 className="text-center text-[clamp(28px,4vw,44px)] font-semibold tracking-[-0.02em] text-[#0a0a0a]">
                What you work with every day
              </h2>
              <div className="mt-10 grid gap-5 sm:grid-cols-2">
                {content.capabilities.map(([title, body]) => (
                  <article key={title} className="vos-shadow-soft rounded-3xl bg-white p-7">
                    <span className="inline-block h-1 w-10 rounded-full" style={{ background: accent }} />
                    <h3 className="mt-4 text-[17px] font-semibold text-[#0a0a0a]">{title}</h3>
                    <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#4b5563]">{body}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* method / managed / pricing: detail bands */}
        {"details" in content && content.details && (
          <section className="border-t border-[#f1f3f6] bg-[#fbfcfe] px-6 py-16 sm:py-20" aria-label="More detail">
            <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-2">
              {content.details.map(([heading, items]: readonly [string, readonly string[]]) => (
                <div key={heading}>
                  <h2 className="flex items-center gap-3 text-[20px] font-semibold tracking-tight text-[#0a0a0a]">
                    <span className="inline-block h-2.5 w-2.5 rounded-[3px]" style={{ background: accent }} />
                    {heading}
                  </h2>
                  <ul className="mt-5 space-y-3">
                    {items.map((item) => (
                      <li key={item} className="flex items-start gap-3 text-[15px] leading-relaxed text-[#4b5563]">
                        <span
                          className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: accent }}
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {page === "managed" && (
          <section id="managed-form" className="vos-panel-page scroll-mt-28 px-6 py-16 sm:py-20">
            <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-2 lg:gap-14">
              <div>
                <p className="text-[12px] font-medium uppercase tracking-[0.16em]" style={{ color: accent }}>
                  Meridian Intelligence
                </p>
                <h2 className="mt-4 text-[clamp(28px,4vw,44px)] font-semibold leading-[1.08] tracking-[-0.02em] text-[#0a0a0a]">
                  Three prospects. Reviewed for your brief.
                </h2>
                <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-[#4b5563]">
                  Tell us what you sell and who you want to reach. Get a manually reviewed list of named
                  decision-makers with their role, company, a public contact route and sourced evidence for
                  why they fit.
                </p>
                <ul className="mt-5 space-y-2 text-[15px] text-[#4b5563]">
                  <li>Named person, role, and company</li>
                  <li>Match explanation with source links</li>
                  <li>Suggested opener, with assumptions marked</li>
                </ul>
                <p className="mt-4 text-[14px] text-[#6b7280]">
                  A managed service, not an instant result. We review your brief and confirm scope and
                  delivery timing by email. No account or payment required.
                </p>
                <p className="mt-5 text-[17px] font-medium" style={{ color: accent }}>
                  3 manually reviewed prospects free
                </p>
              </div>
              <ManagedForm />
            </div>
          </section>
        )}

        {page === "pricing" && (
          <section id="sales-form" className="vos-panel-page scroll-mt-28 px-6 py-16 sm:py-20">
            <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-14">
              <div>
                <p className="text-[12px] font-medium uppercase tracking-[0.16em]" style={{ color: accent }}>
                  Enterprise
                </p>
                <h2 className="mt-4 text-[clamp(28px,4vw,44px)] font-semibold leading-[1.08] tracking-[-0.02em] text-[#0a0a0a]">
                  Custom terms for larger teams.
                </h2>
                <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-[#4b5563]">
                  More users, more campaigns and a brief allowance that matches your outbound volume. Tell us
                  what you need and we will reply with terms within a business day.
                </p>
              </div>
              <SalesForm />
            </div>
          </section>
        )}
      </main>

      <VosSiteFooter />
    </div>
  );
}
