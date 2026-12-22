"use client";

import { useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import Nav from "./voiceos/nav";
import Footer from "./voiceos/footer";
import { SectionFaq } from "./voiceos/faq";
import "./voiceos/voiceos.css";

const plans = [
  { id: "trial", name: "Trial", price: "Free", period: "7 days", features: ["1 user", "1 active campaign", "20 research briefs"] },
  { id: "solo", name: "Solo", price: "$29", period: "/ month", features: ["1 user", "3 active campaigns", "200 briefs per month"] },
  { id: "team", name: "Team", price: "$79", period: "/ month", features: ["3 users including admin", "10 active campaigns", "750 shared briefs per month", "Team access and lead assignment"] },
  { id: "enterprise", name: "Enterprise", price: "Custom", period: "", features: ["Custom users and limits", "Shared workspace and roles", "Contact sales for terms"] },
] as const;

export default function PricingPage({ onNavigate, signedIn }: {
  onNavigate: (view: "home" | "login" | "signup" | "app") => void;
  onSelectPlan?: (plan: string) => void;
  currentPlan?: string;
  signedIn: boolean;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  function requestPlan(plan: string) {
    setSelected(plan);
    setStatus("idle");
    requestAnimationFrame(() => document.getElementById("pricing-sales")?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }));
  }
  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    const data = new FormData(event.currentTarget);
    const response = await fetch("/api/sales-requests", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: data.get("name"), email: data.get("email"), company: data.get("company"), teamSize: Number(data.get("teamSize")), message: "Plan requested: " + selected + "\\n" + data.get("message") }),
    }).catch(() => null);
    setStatus(response?.ok ? "done" : "error");
  }
  return (
    <div className="vos min-h-screen bg-white text-[#101318]">
      <Nav tone="light" signedIn={signedIn} onNavigate={view => {
        if (view === "pricing") window.scrollTo({ top: 0, behavior: "auto" });
        else onNavigate(view);
      }} />
      <main className="mx-auto max-w-[1280px] px-5 pb-12 pt-32 sm:px-8 sm:pt-36">
        <button onClick={() => onNavigate("home")} className="inline-flex items-center gap-2 text-sm font-medium text-[#175bb8]"><ArrowLeft size={16} /> Meridian home</button>
        <div className="mx-auto mt-8 max-w-3xl text-center">
          <p className="text-sm font-semibold text-[#175bb8]">Pricing</p>
          <h1 className="mt-3 text-[clamp(44px,6vw,80px)] font-bold leading-[1.04] tracking-[-0.04em]">Plans for your sales workflow.</h1>
          <p className="mt-5 text-lg leading-relaxed text-[#435164]">Start with a seven-day trial, then choose a plan for your workspace.</p>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {plans.map(plan => <article key={plan.id} className={"flex flex-col rounded-[26px] border p-6 sm:p-7 " + (plan.id === "team" ? "border-[#9cbef0] bg-[#f0f6ff] vos-shadow-lift" : "border-[#dce4ed] bg-white")}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-semibold">{plan.name}</h2>
              {plan.id === "team" && <span className="rounded-full bg-[#dceaff] px-3 py-1 text-xs font-semibold text-[#175bb8]">Team access</span>}
            </div>
            <p className="mt-6 text-4xl font-bold tracking-tight">{plan.price} <span className="text-base font-normal text-[#435164]">{plan.period}</span></p>
            <ul className="mt-6 flex-1 space-y-3 border-t border-[#d5dfec] pt-5">
              {plan.features.map(feature => <li key={feature} className="flex gap-2 text-sm leading-relaxed text-[#344354]"><Check size={16} className="mt-0.5 shrink-0 text-[#175bb8]" />{feature}</li>)}
            </ul>
            <button onClick={() => plan.id === "trial" ? onNavigate(signedIn ? "app" : "signup") : requestPlan(plan.name)}
              className={"mt-6 rounded-full px-5 py-3 font-semibold " + (plan.id === "team" ? "bg-[#101820] text-white" : "border border-[#bdcbdc] bg-white text-[#152438]")}>
              {plan.id === "trial" ? signedIn ? "Open workspace" : "Start free trial" : plan.id === "enterprise" ? "Contact sales" : "Request " + plan.name}
            </button>
          </article>)}
        </div>
        <p className="mt-6 text-center text-sm text-[#435164]">One brief covers one lead. Re-research uses another brief. Imports and discovery use none. Paid plans are activated by Meridian after payment.</p>
        {selected && <form id="pricing-sales" onSubmit={send} className="mx-auto mt-10 grid max-w-2xl gap-3 rounded-2xl border border-[#d9e1eb] bg-[#f7faff] p-6 sm:grid-cols-2">
          <h2 className="text-xl font-semibold sm:col-span-2">Request {selected}</h2>
          {["name", "email", "company", "teamSize"].map((field, i) => <label key={field} className="grid gap-1 text-sm font-medium">
            {["Name", "Work email", "Company", "Team size"][i]}
            <input required name={field} type={field === "email" ? "email" : field === "teamSize" ? "number" : "text"} min={field === "teamSize" ? 1 : undefined} className="rounded-lg border border-[#c6d3e2] bg-white p-3" />
          </label>)}
          <label className="grid gap-1 text-sm font-medium sm:col-span-2">Message<textarea name="message" required minLength={10} maxLength={1800} className="rounded-lg border border-[#c6d3e2] bg-white p-3" /></label>
          <button disabled={status === "sending"} className="rounded-full bg-[#101820] px-5 py-3 text-white">Send request</button>
          {status === "done" && <p role="status">Request received.</p>}
          {status === "error" && <p role="alert">Could not send your request. Please try again.</p>}
        </form>}
      </main>
      <SectionFaq />
      <Footer onNavigate={view => onNavigate(view === "pricing" ? "home" : view)} />
    </div>
  );
}
