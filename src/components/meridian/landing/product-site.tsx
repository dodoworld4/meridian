import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { MeridianLogo } from "./logo";
import { researchNavigation } from "@/lib/research-navigation";
import { PLANS } from "@/lib/plans";

export function ProductSite({ children, active }: { children: ReactNode; active?: string }) {
  return (
    <div className="product-site min-h-screen">
      <header className="product-site-header">
        <div className="product-frame flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5">
          <Link href="/" aria-label="Meridian home"><MeridianLogo size={25} /></Link>
          <nav aria-label="Main navigation" className="order-last flex w-full flex-wrap gap-x-5 gap-y-2 border-t border-line pt-3 text-sm lg:order-none lg:w-auto lg:border-0 lg:pt-0">
            {researchNavigation.map(({ slug, label }) =>
              <Link href={"/research/" + slug} key={slug} className="product-link" aria-current={active === slug ? "page" : undefined}>{label}</Link>
            )}
          </nav>
          <div className="flex items-center gap-4 text-sm">
            <a href="/#/login" className="product-link">Log in</a>
            <a href="/#/signup" className="product-button product-button-small">Get started <ArrowUpRight size={14} aria-hidden /></a>
          </div>
        </div>
      </header>
      {children}
      <footer className="border-t border-line">
        <div className="product-frame flex flex-wrap items-center justify-between gap-6 py-9">
          <Link href="/" aria-label="Meridian home"><MeridianLogo /></Link>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
            <Link href="/research/faq" className="product-link">Help</Link>
            <Link href="/connect/chatgpt" className="product-link">Connect ChatGPT</Link>
            <Link href="https://github.com/dodoworld4/meridian" className="product-link">GitHub</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export function ProductPricing({ headingLevel = 2 }: { headingLevel?: 1 | 2 }) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <section id="pricing" className="product-frame product-section scroll-mt-6">
      <div className="product-plan grid gap-8 rounded-2xl border border-goldline p-6 sm:p-9 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
        <div>
          <Heading className="product-section-title">One Meridian plan.</Heading>
          <p className="mt-5 text-4xl font-semibold tracking-tight">US${PLANS.pro.price}<span className="ml-2 text-base font-normal text-inkmuted">/ month</span></p>
          <a href="/#/signup" className="product-button mt-6">Create a workspace <ArrowUpRight size={16} aria-hidden /></a>
          <p className="mt-4 text-sm text-inkmuted">Paid activation is pending. Signup requires no payment details.</p>
        </div>
        <ul className="grid content-center gap-3.5 text-sm sm:text-base">
          {PLANS.pro.features.map((feature) => <li key={feature} className="flex items-start gap-3"><Check size={17} className="mt-1 shrink-0 text-gold" aria-hidden />{feature}</li>)}
        </ul>
      </div>
    </section>
  );
}
