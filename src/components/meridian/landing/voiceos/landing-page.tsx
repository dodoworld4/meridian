"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { PlanTier } from "@/lib/entitlements";
import Nav from "./nav";
import Hero from "./hero";
import MotionLayer from "./motion-layer";
import Footer from "./footer";
import LightRaysBackdrop from "./light-rays-backdrop";
/* voiceos.css is imported globally in src/app/layout.tsx so inner
   pages (research, legal, 404) share the same tokens. */

const SECTION_ANCHORS = [
  "product",
  "top",
];

const exploreLinks = [
  { title: "Product", description: "Explore the research workspace.", href: "/research/product" },
  { title: "How it works", description: "See how Meridian checks sources.", href: "/research/method" },
  { title: "Managed research", description: "Request a reviewed prospect sample.", href: "/research/managed" },
  { title: "Pricing", description: "Compare plans and allowances.", href: "/research/pricing" },
];

export default function VoiceosLanding({
  signedIn,
  onNavigate,
}: {
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
  onSelectPlan?: (plan: PlanTier) => void;
}) {
  useEffect(() => {
    // Deep links like /#product should still land on their section.
    const anchor = window.location.hash.replace(/^#\/?/, "");
    if (!SECTION_ANCHORS.includes(anchor)) return;
    const frame = requestAnimationFrame(() => {
      document
        .getElementById(anchor)
        ?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div id="top" className="vos relative min-h-screen bg-white">
      {/* the hero's light-warp rays carried down the whole page, behind
          every section (no particles, streaks only) */}
      <LightRaysBackdrop />
      <div className="relative z-10">
        {/* bra-ko-inspired interaction chrome: adaptive cursor, magnetic
            buttons, smooth scrolling. No-ops on touch / reduced motion. */}
        <MotionLayer />
        <Nav signedIn={signedIn} onNavigate={onNavigate} />
        <Hero signedIn={signedIn} onNavigate={onNavigate} />
        <section id="product" aria-label="Explore Meridian" className="px-5 py-14 sm:px-8 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <h2 className="mb-6 text-2xl font-semibold tracking-tight text-[#101318] sm:text-3xl">Explore Meridian</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {exploreLinks.map((item) => (
                <Link key={item.href} href={item.href} className="group rounded-2xl border border-[#e2e8f0] bg-white p-5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-[#126ff6]">
                  <span className="flex items-center justify-between gap-3 font-semibold text-[#101318]">{item.title}<ArrowUpRight size={17} className="text-[#126ff6] transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
                  <span className="mt-2 block text-sm leading-relaxed text-[#475569]">{item.description}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
        <Footer onNavigate={onNavigate} />
      </div>
    </div>
  );
}
