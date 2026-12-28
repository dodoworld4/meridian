import Link from "next/link";
import type { ReactNode } from "react";
import { VosSiteNav, VosSiteFooter } from "@/components/meridian/landing/voiceos/site-chrome";

export const legalContact = "/contact";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="vos min-h-screen bg-[#f7f7f8]">
      <VosSiteNav />
      <main className="mx-auto max-w-3xl px-5 py-14 sm:px-6 sm:py-16">
        <article className="rounded-xl border border-[#e5e7eb] bg-white p-6 sm:p-10">
          <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#1d4ed8]">Legal</p>
          <h1 className="mt-2 text-[clamp(26px,3.6vw,36px)] font-semibold leading-[1.1] tracking-[-0.025em] text-[#111318]">
            {title}
          </h1>
          <p className="mt-2 font-mono text-[12px] text-[#6b7280]">Effective December 10, 2026</p>
          <div className="vos-article mt-8 border-t border-[#e5e7eb] pt-8">
            {children}
          </div>
        </article>
        <nav aria-label="Legal pages" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] text-[#4b5563]">
          <Link href="/" className="transition-colors hover:text-[#111318]">Home</Link>
          <Link href="/privacy" className="transition-colors hover:text-[#111318]">Privacy Policy</Link>
          <Link href="/terms" className="transition-colors hover:text-[#111318]">Terms of Service</Link>
          <Link href="/security" className="transition-colors hover:text-[#111318]">Security</Link>
        </nav>
      </main>
      <VosSiteFooter />
    </div>
  );
}
