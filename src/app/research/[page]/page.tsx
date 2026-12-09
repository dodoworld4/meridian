import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LogoMark } from "@/components/meridian/landing/soty/soty-nav";
import { ManagedResearch } from "@/components/meridian/landing/managed-research";
import { researchNavigation } from "@/lib/research-navigation";
import { researchOffers } from "@/lib/managed-research";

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
      ["How delivery works", "Send a brief below. The free sample covers three prospects and the pilot covers 25. The pilot checkout follows submission. Meridian reviews the results and sends the CSV by email."],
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
    title: "Start with three prospects",
    description: "Try the managed service on your target audience, then request a larger batch when you know the criteria work for you.",
    sections: [
      ["Free sample", "Three named prospects with role, company, a public contact route and supporting evidence."],
      ["Pilot", "25 named prospects for " + researchOffers.pilot.price + ". Pay once through Razorpay after submitting your brief."],
      ["Growth and Scale", "Growth at US$199 and Scale at US$399 are proposed packages. Scope and availability are confirmed separately."],
    ],
  },
  faq: {
    title: "Questions about Meridian",
    description: "What to expect from the workspace and the managed prospect research service.",
    sections: [
      ["What counts as one prospect?", "One named person with a current role and company matching the brief. Different people at the same company may be included when each fits your buyer criteria."],
      ["Does every prospect have an email address?", "Every reviewed row includes a public contact route. A work email is included when publicly verified."],
      ["How do I receive the pilot?", "Submit a brief, check that the reference is saved, and open Razorpay using the same email address. Meridian verifies payment manually and delivers the reviewed CSV by email."],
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

  return (
    <div className="soty min-h-screen bg-[#0a0514] text-[#f2ede3]">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <LogoMark className="size-8" /><span className="soty-wordmark">Meridian</span>
          </Link>
          <div className="flex gap-4 text-sm"><Link className="hover:underline" href="/#/login">Log in</Link><Link className="hover:underline" href="/#/signup">Sign up</Link></div>
          <nav aria-label="Primary" className="order-last flex w-full flex-wrap gap-x-6 gap-y-2 text-sm md:order-none md:w-auto">
            {researchNavigation.map(({ slug, label }) => <Link key={slug} href={"/research/" + slug}
              aria-current={slug === page ? "page" : undefined}
              className={slug === page ? "text-[#c6b4ea] underline underline-offset-4" : "text-white/75 hover:text-white"}>{label}</Link>)}
          </nav>
        </div>
      </header>

      <main>
        <div className="border-b border-white/10 bg-[radial-gradient(ellipse_at_top_right,#30194c,transparent_65%)]">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
            <h1 className="max-w-4xl font-serif text-5xl leading-[1.05] sm:text-7xl">{content.title}</h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/75">{content.description}</p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link href={page === "product" ? "/#/signup" : "/research/managed#managed-research"}
                className="rounded-full bg-[#7c4dd0] px-5 py-3 font-medium text-white">
                {page === "product" ? "Create an account" : "Request research"}
              </Link>
              {page === "product" && <Link href="/#/app/prospects" className="rounded-full border border-white/20 px-5 py-3">Open workspace</Link>}
              {page === "pricing" && <Link href="/#/pricing" className="rounded-full border border-white/20 px-5 py-3">Workspace plans</Link>}
            </div>
          </div>
        </div>
        <section className="mx-auto grid max-w-7xl gap-4 px-5 py-12 sm:px-8 lg:grid-cols-3">
          {content.sections.map(([title, body]) => <article className="rounded-2xl border border-white/15 bg-white/[0.025] p-6" key={title}>
            <h2 className="font-serif text-2xl">{title}</h2><p className="mt-4 leading-relaxed text-white/75">{body}</p>
          </article>)}
        </section>
        {page === "managed" && <ManagedResearch />}
      </main>
      <footer className="mx-auto flex max-w-7xl flex-wrap gap-5 border-t border-white/10 px-5 py-8 text-sm text-white/75 sm:px-8">
        <Link href="/">Meridian home</Link><Link href="/research/method">Research method</Link><Link href="/research/faq">Help</Link>
      </footer>
    </div>
  );
}
