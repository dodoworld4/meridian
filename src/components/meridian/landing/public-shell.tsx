import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { MeridianLogo } from "./logo";
import { researchNavigation } from "@/lib/research-navigation";

export function PublicShell({ children, active }: { children: ReactNode; active?: string }) {
  return (
    <div className="meridian-paper min-h-screen">
      <header className="border-b border-line bg-bgbg">
        <div className="meridian-frame flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
          <Link href="/" aria-label="Meridian home"><MeridianLogo size={24} /></Link>
          <nav aria-label="Main navigation" className="order-last flex w-full flex-wrap gap-x-5 gap-y-2 border-t border-line pt-3 text-sm lg:order-none lg:w-auto lg:border-0 lg:pt-0">
            {researchNavigation.map(({ slug, label }) => (
              <Link key={slug} href={"/research/" + slug} aria-current={active === slug ? "page" : undefined}
                className="meridian-nav-link">{label}</Link>
            ))}
          </nav>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/#/login" className="meridian-nav-link">Log in</Link>
            <Link href="/#/signup" className="meridian-action meridian-action-small">Get started <ArrowUpRight size={14} aria-hidden /></Link>
          </div>
        </div>
      </header>
      {children}
      <footer className="border-t border-line">
        <div className="meridian-frame flex flex-wrap items-center justify-between gap-5 py-7">
          <Link href="/" aria-label="Meridian home"><MeridianLogo /></Link>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <Link href="/research/faq" className="meridian-nav-link">Help</Link>
            <Link href="/connect/chatgpt" className="meridian-nav-link">Connect ChatGPT</Link>
            <Link href="https://github.com/dodoworld4/meridian" className="meridian-nav-link">GitHub</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
