import Link from "next/link";
import { VosSiteNav, VosSiteFooter } from "@/components/meridian/landing/voiceos/site-chrome";

export const metadata = { title: "Page not found | Meridian" };

export default function NotFound() {
  return (
    <div className="vos min-h-screen bg-white">
      <VosSiteNav />
      <main className="mx-auto flex min-h-[70vh] max-w-3xl flex-col items-center justify-center px-6 pb-20 pt-36 text-center sm:pt-44">
        <p className="font-mono text-[13px] uppercase tracking-[0.16em] text-[#126FF6]">404</p>
        <h1 className="mt-4 text-[clamp(36px,6vw,64px)] font-semibold leading-[1.02] tracking-[-0.03em] text-[#0a0a0a]">
          This page doesn&rsquo;t exist.
        </h1>
        <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-[#4b5563]">
          The link may be outdated. Start from the overview, or jump straight into the research method and
          pricing.
        </p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/"
            className="inline-flex h-[52px] items-center rounded-full bg-[#0a0a0a] px-7 text-[16px] font-medium text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(0,0,0,0.28)]"
          >
            Back to home
          </Link>
          <Link
            href="/research/product"
            className="inline-flex h-[52px] items-center rounded-full bg-white px-7 text-[16px] font-medium text-[#0a0a0a] vos-shadow-soft transition-all duration-200 hover:-translate-y-0.5"
          >
            See the product
          </Link>
        </div>
      </main>
      <VosSiteFooter />
    </div>
  );
}
