import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { researchNavigation } from "@/lib/research-navigation";
import { DashboardPreview } from "@/components/meridian/landing/dashboard-preview";
import { VosSiteNav, VosSiteFooter, VosPageHero } from "@/components/meridian/landing/voiceos/site-chrome";
import { MethodExplorer } from "@/components/meridian/landing/voiceos/method-explorer";
import { SalesForm } from "@/components/meridian/landing/voiceos/sales-form";
import { ManagedForm } from "@/components/meridian/landing/voiceos/managed-form";

const pages = {
  product: {
    title: "Decide who to contact next",
    description: "Build a prospect list, inspect the evidence behind each recommendation, and work your next actions in Meridian.",
    sections: [
      ["Define the people you want to reach", "Create a campaign with the roles, seniority, industries, regions and company characteristics that matter. Import a CSV or Excel list, bring prospects from connected providers, or use web discovery."],
      ["Work from a shared prospect list", "Search people by name, role or company across campaigns. Open a research brief, inspect its sources, add people to your watchlist and update pipeline status."],
      ["Prepare the first conversation", "Use campaign research to understand fit and timing, then review the suggested conversation starters before reaching out. Follow progress in the CRM."],
    ],
  },
  managed: {
    title: "Get named prospects researched for you",
    description: "Share your ideal buyer. Meridian Intelligence delivers a manually reviewed set of people your team can contact.",
    sections: [
      ["Who you will get", "Each row includes a named person, current role, company and a public contact route. A work email is included when the reviewer can verify it publicly."],
      ["Why they made the list", "The report explains the person’s fit and includes source links and evidence. The reviewer marks inferred buying signals separately from observed facts."],
      ["How delivery works", "Send a brief below. For an automatic sample of up to three people, use the homepage. This form requests manual review. Meridian reviews the results and sends the CSV by email."],
    ],
  },
  method: {
    title: "From a buyer brief to a contact list",
    description: "The same research process supports your Meridian campaigns and the managed service.",
    sections: [
      ["Specify the buyer and their business", "Start with job functions and seniority. Add the markets, industries and company sizes you sell to, plus exclusions and any signals worth prioritizing."],
      ["Find the person and check the evidence", "Confirm the current role and company using public sources. Identify a professional profile or contact page. Keep the source link next to the claim it supports."],
      ["Review fit, timing and outreach", "Treat a factor such as a new job opening or expansion as evidence. Explain what it might mean for the sales conversation and flag inferences. Review the brief before updating the CRM or delivering the CSV."],
    ],
  },
  pricing: {
    title: "Plans for your research workflow",
    description: "Start with a seven day trial or choose a plan for your individual or shared workspace.",
    sections: [
      ["Research briefs", "One brief covers one lead. Researching the same lead again uses another brief. Imports and discovery do not consume briefs."],
      ["Shared workspaces", "Team and Enterprise accounts can share campaigns and assign leads. Members can update their assigned leads and log activity."],
      ["Plan activation", "Meridian activates paid plans after payment is confirmed. Existing campaigns remain viewable when a plan expires."],
    ],
  },
  faq: {
    title: "Questions about Meridian",
    description: "What to expect from the workspace and the managed prospect research service.",
    sections: [
      ["What counts as one prospect?", "One named person with a current role and company matching the brief. Different people at the same company may be included when each fits your buyer criteria."],
      ["Does every prospect have an email address?", "Every reviewed row includes a public contact route. A work email is included when publicly verified."],
      ["How do I receive my sample?", "Submit your brief. Meridian reviews it and follows up using the email address on your request."],
      ["Can I research my own list?", "Yes. Create an account, start a campaign and import your list. Use the Prospects workspace to inspect people across campaigns, review their research and track pipeline progress."],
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
  return isPageKey(page) ? { title: pages[page].title + " | Meridian", description: pages[page].description } : {};
}

export default async function ResearchPage({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  if (!isPageKey(page)) notFound();
  const content = pages[page];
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
    <div className="vos min-h-screen bg-white">
      <VosSiteNav active={"/research/" + page} />

      <main>
        <VosPageHero eyebrow={label} title={content.title} description={content.description}>
          <Link
            href={primaryCta.href}
            className="inline-flex h-[52px] items-center rounded-full bg-[#0a0a0a] px-7 text-[16px] font-medium text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(0,0,0,0.28)]"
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

        {page === "product" && (
          <section className="vos-tour-wrap vos-panel-sky px-4 py-16 sm:px-6 sm:py-20" aria-label="Interactive product demo">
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
                      ? "vos-panel-chip vos-shadow-lift border border-[#cfe2fb]"
                      : "vos-shadow-soft bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-[16px] font-semibold text-[#0a0a0a]">{plan.name}</h3>
                    {plan.featured && (
                      <span className="rounded-full bg-[#126FF6] px-3 py-1 font-mono text-[11px] text-white">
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
                        ? "bg-[#126FF6] text-white hover:-translate-y-px hover:shadow-[0_8px_20px_rgba(18,111,246,0.35)]"
                        : "border border-[#e5e7eb] text-[#0a0a0a] hover:border-[#c9ced6]"
                    }`}
                  >
                    {plan.name === "Enterprise" ? "Talk to us" : plan.name === "Trial" ? "Start trial" : "Choose " + plan.name}
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

        {page === "faq" ? (
          <section id="faq-list" aria-label="Frequently asked questions" className="mx-auto max-w-3xl px-6 py-16 sm:py-20">
            <div className="vos-shadow-soft overflow-hidden rounded-3xl bg-white">
              {content.sections.map(([title, body]: readonly [string, string], i) => (
                <details key={title} className="group border-b border-[#f1f3f6] last:border-0">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 text-[16px] font-medium text-[#0a0a0a] transition-colors hover:bg-[#f8fafd] sm:px-8 [&::-webkit-details-marker]:hidden">
                    {title}
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#eaf3ff] text-[#126FF6] transition-transform duration-200 group-open:rotate-45">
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

        {page === "managed" && (
          <section id="managed-form" className="vos-panel-sky scroll-mt-28 px-6 py-16 sm:py-20">
            <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-2 lg:gap-14">
              <div>
                <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-[#126FF6]">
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
                <p className="mt-5 text-[17px] font-medium text-[#126FF6]">
                  3 manually reviewed prospects free
                </p>
              </div>
              <ManagedForm />
            </div>
          </section>
        )}

        {page === "pricing" && (
          <section id="sales-form" className="vos-panel-sky scroll-mt-28 px-6 py-16 sm:py-20">
            <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-14">
              <div>
                <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-[#126FF6]">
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
