import Link from "next/link";
import type { ReactNode } from "react";
import { MeridianLogo } from "@/components/meridian/landing/logo";

export const legalContact = "dodoworld04@gmail.com";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="meridian-legal min-h-screen bg-bgbg text-ink">
      <div className="mx-auto max-w-3xl px-5 py-8 sm:px-8 sm:py-12">
        <Link href="/" aria-label="Meridian home"><MeridianLogo /></Link>
        <article className="mt-9 rounded-2xl border border-line bg-panel p-5 sm:p-10">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-3 text-sm text-inkmuted">Effective December 10, 2026</p>
          <div className="mt-8 space-y-6 text-sm leading-7 text-inkmuted [&_a]:text-ink [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-ink">
            {children}
          </div>
        </article>
        <nav aria-label="Legal pages" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm underline underline-offset-4">
          <Link href="/">Home</Link>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Service</Link>
          <Link href="/security">Security</Link>
        </nav>
      </div>
    </main>
  );
}
