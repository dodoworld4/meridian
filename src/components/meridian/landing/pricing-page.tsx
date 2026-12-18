"use client";

import { useState } from "react";
import { Check, ArrowLeft } from "lucide-react";
import { PLANS } from "@/lib/plans";
import Nav from "./voiceos/nav";
import Footer from "./voiceos/footer";
import { SectionFaq } from "./voiceos/faq";
import "./voiceos/voiceos.css";

type Navigate = (view: "home" | "login" | "signup" | "app") => void;

export default function PricingPage({ onNavigate, onSelectPlan, currentPlan, signedIn }: {
  onNavigate: Navigate;
  onSelectPlan?: (plan: string) => void;
  currentPlan?: string;
  signedIn: boolean;
}) {
  const [salesOpen, setSalesOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    const data = new FormData(event.currentTarget);
    const response = await fetch("/api/sales-requests", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: data.get("name"), email: data.get("email"), company: data.get("company"), teamSize: Number(data.get("teamSize")), message: data.get("message") }),
    }).catch(() => null);
    setStatus(response?.ok ? "done" : "error");
  }

  return (
    <div className="vos min-h-screen bg-white text-[#101318]">
      <Nav signedIn={signedIn} onNavigate={view => {
        if (view === "pricing") window.scrollTo({ top: 0, behavior: "auto" });
        else onNavigate(view);
      }} />
      <main className="mx-auto max-w-[1200px] px-5 pb-12 pt-32 sm:px-8 sm:pt-36">
        <button onClick={() => onNavigate("home")} className="inline-flex items-center gap-2 text-sm font-medium text-[#175bb8]"><ArrowLeft size={16} /> Meridian home</button>
        <div className="mx-auto mt-8 max-w-3xl text-center">
          <p className="text-sm font-semibold text-[#175bb8]">Pricing</p>
          <h1 className="mt-3 text-[clamp(44px,6vw,80px)] font-bold leading-[1.04] tracking-[-0.04em]">Plans for your sales workflow.</h1>
          <p className="mt-5 text-lg leading-relaxed text-[#435164]">Start researching prospects for free or choose Meridian for a larger outbound workflow.</p>
        </div>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {(["free", "pro", "scale"] as const).map(id => {
            const plan = PLANS[id];
            const current = signedIn && currentPlan === id;
            return <article key={id} className={"flex flex-col rounded-[26px] border p-6 sm:p-7 " + (id === "pro" ? "border-[#9cbef0] bg-[#f0f6ff] vos-shadow-lift" : "border-[#dce4ed] bg-white")}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-semibold">{plan.name}</h2>
                {id === "pro" && <span className="rounded-full bg-[#dceaff] px-3 py-1 text-xs font-semibold text-[#175bb8]">Recommended</span>}
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[#435164]">{plan.tagline}</p>
              <p className="mt-6 text-4xl font-bold tracking-tight">{id === "scale" ? "Contact sales" : id === "free" ? "Free" : "$" + plan.price}
                {id === "pro" && <span className="ml-1 text-base font-normal text-[#435164]">/ month</span>}
              </p>
              <button disabled={current} onClick={() => {
                if (id === "scale") {
                  setSalesOpen(true);
                  requestAnimationFrame(() => document.getElementById("pricing-sales")?.scrollIntoView({ block: "center" }));
                } else if (onSelectPlan) onSelectPlan(id);
                else onNavigate(signedIn ? "app" : "signup");
              }} className={"mt-5 rounded-full px-5 py-3 font-semibold disabled:opacity-60 " + (id === "pro" ? "bg-[#101820] text-white" : "border border-[#bdcbdc] bg-white text-[#152438]")}>
                {current ? "Current plan" : id === "scale" ? "Contact sales" : id === "free" ? "Start free" : "Get Meridian"}
              </button>
              <ul className="mt-6 space-y-3 border-t border-[#d5dfec] pt-5">
                {plan.features.map(feature => <li key={feature} className="flex gap-2 text-sm leading-relaxed text-[#344354]"><Check size={16} className="mt-0.5 shrink-0 text-[#175bb8]" />{feature}</li>)}
              </ul>
            </article>;
          })}
        </div>
        {salesOpen && <form id="pricing-sales" onSubmit={send} className="mx-auto mt-10 grid max-w-2xl gap-3 rounded-2xl border border-[#d9e1eb] bg-[#f7faff] p-6 sm:grid-cols-2">
          <h2 className="text-xl font-semibold sm:col-span-2">Contact sales</h2>
          {["name", "email", "company", "teamSize"].map((field, i) => <label key={field} className="grid gap-1 text-sm font-medium">
            {["Name", "Work email", "Company", "Team size"][i]}
            <input required name={field} type={field === "email" ? "email" : field === "teamSize" ? "number" : "text"} min={field === "teamSize" ? 1 : undefined} className="rounded-lg border border-[#c6d3e2] bg-white p-3" />
          </label>)}
          <label className="grid gap-1 text-sm font-medium sm:col-span-2">Message<textarea name="message" required minLength={10} maxLength={2000} className="rounded-lg border border-[#c6d3e2] bg-white p-3" /></label>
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
