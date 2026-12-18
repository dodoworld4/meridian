import Link from "next/link";
import type { ReactNode } from "react";
import { VosSiteNav, VosSiteFooter } from "@/components/meridian/landing/voiceos/site-chrome";

export const legalContact = "dodoworld04@gmail.com";

/*
 * Legal pages in the VoiceOS look: glass pill nav, white readable
 * article on a soft card, watermark footer — same chrome as the
 * research pages so the whole site reads as one product.
 */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="vos min-h-screen bg-white">
      <VosSiteNav />
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-36 sm:pt-44">
        <article className="vos-shadow-soft rounded-3xl bg-white p-6 sm:p-10">
          <h1 className="text-[clamp(28px,4vw,40px)] font-semibold leading-[1.05] tracking-[-0.02em] text-[#0a0a0a]">
            {title}
          </h1>
          <p className="mt-3 font-mono text-[13px] text-[#9aa0a6]">Effective December 10, 2026</p>
          <div className="vos-article mt-8">
            {children}
          </div>
        </article>
        <nav aria-label="Legal pages" className="mt-8 flex flex-wrap gap-x-5 gap-y-2 font-mono text-[13px] text-[#4b5563]">
          <Link href="/" className="transition-colors hover:text-[#0a0a0a]">Home</Link>
          <Link href="/privacy" className="transition-colors hover:text-[#0a0a0a]">Privacy Policy</Link>
          <Link href="/terms" className="transition-colors hover:text-[#0a0a0a]">Terms of Service</Link>
          <Link href="/security" className="transition-colors hover:text-[#0a0a0a]">Security</Link>
        </nav>
      </main>
      <VosSiteFooter />
    </div>
  );
}
