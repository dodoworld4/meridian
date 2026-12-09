import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/meridian/landing/public-shell";
import { PublicPricing } from "@/components/meridian/landing/public-pricing";
import { ManagedResearch } from "@/components/meridian/landing/managed-research";
import { researchNavigation } from "@/lib/research-navigation";
import { PLANS } from "@/lib/plans";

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
      ["How delivery works", "Send a brief below. The free sample covers three prospects. Meridian reviews the results and sends the CSV by email."],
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
    title: "One plan for Meridian",
    description: "One workspace plan for sourcing, researching and reaching the right people.",
    sections: [
      ["USD " + PLANS.pro.price + " / month", "Paid activation is pending. Create a workspace without entering payment details."],
      ["Prospect discovery and research", PLANS.pro.features.slice(0, 2).join(". ") + "."],
      ["Integrations and outreach", PLANS.pro.features.slice(2).join(". ") + "."],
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
  if (page === "pricing") return <PublicShell active={page}><main><PublicPricing headingLevel={1} /></main></PublicShell>;

  return (
    <PublicShell active={page}>
      <main>
        <div className="meridian-hero border-b border-line">
          <div className="meridian-frame py-14 sm:py-20">
            <h1 className="meridian-display max-w-5xl">{content.title}</h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-inkmuted">{content.description}</p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link href={page === "product" ? "/#/signup" : "/research/managed#managed-research"}
                className="meridian-action">
                {page === "product" ? "Create a workspace" : "Request research"}
              </Link>
              {page === "product" && <Link href="/#/app/prospects" className="meridian-nav-link inline-flex items-center px-2 text-sm">Open workspace</Link>}
              {page === "product" && <Link href="/connect/chatgpt" className="meridian-nav-link inline-flex items-center px-2 text-sm">Connect ChatGPT</Link>}
            </div>
          </div>
        </div>
        <section className="meridian-frame meridian-section grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {content.sections.map(([title, body]) => <article className="rounded-2xl border border-line bg-panel p-6" key={title}>
            <h2 className="text-xl font-semibold tracking-tight">{title}</h2><p className="mt-4 leading-relaxed text-inkmuted">{body}</p>
          </article>)}
        </section>
        {page === "managed" && <ManagedResearch />}
      </main>
    </PublicShell>
  );
}
