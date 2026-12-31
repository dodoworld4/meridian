"use client";
import SellerKnowledge from "./seller-knowledge";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Globe,
  Upload,
  Database,
  Sparkles,
  Check,
  Loader2,
  FileSpreadsheet,
  AlertCircle,
  X,
  BrainCircuit,
  Rocket,
  Building2,
  MapPin,
  Briefcase,
  Users,
  Signal,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FilterMultiSelect } from "@/components/meridian/app/filter-multi-select";
import WebsiteIcpCard from "@/components/meridian/app/website-icp-card";
import type { BuyerIcp } from "@/lib/campaign-intelligence";
import { readResearchHandoff } from "@/lib/research-handoff";
import { api, parseLeadFile, rowsToImport, type ParsedFile, type UserDto } from "@/lib/client-api";
import type { IcpAnalysis as IcpAnalysisLocal } from "@/lib/types";
import {
  EMPTY_FILTERS,
  FILTER_GEOGRAPHIES,
  FILTER_INDUSTRIES,
  FILTER_PERSONAS,
  FILTER_SENIORITIES,
  hasAnyFilter,
  countFilters,
  type CampaignFilters,
} from "@/lib/filters";
import { buyerTargeting, effectiveBuyer, fillTargeting } from "@/lib/buyer-targeting";
import { cn } from "@/lib/utils";

interface WizardProps {
  user: UserDto;
  navigate: (hash: string) => void;
}

type SourceKey = "ai" | "csv" | "apollo" | "lusha";

const EXAMPLES: { label: string; filters: CampaignFilters; notes: string }[] = [
  {
    label: "B2B SaaS",
    filters: {
      industries: ["SaaS & Technology", "FinTech"],
      seniorities: ["C-Suite (CEO, CTO, CFO, COO, CRO)", "VP / Vice President"],
      personas: ["Finance Leaders", "Engineering Leaders"],
      geographies: ["North America", "Europe"],
    },
    notes: `We sell CoilStack, a usage-based billing platform for B2B SaaS companies between 20 and 500 employees (Series A-C). They struggle with billing surprises, failed payments and revenue leakage. Perfect-fit signals: recently shipped usage-based pricing, hiring billing engineers, funded in the last 12 months.`,
  },
  {
    label: "Agency",
    filters: {
      industries: ["Manufacturing", "Industrial & Logistics"],
      seniorities: ["President / Owner", "VP / Vice President", "Director"],
      personas: ["Marketing Leaders"],
      geographies: ["United States"],
    },
    notes: `We run Northlight, a niche digital agency doing SEO and paid acquisition for mid-size manufacturers ($5M-$100M revenue) who rely on trade shows and word of mouth. Perfect-fit signals: hiring marketing staff for the first time, recent plant expansions, new product lines announced in trade press.`,
  },
  {
    label: "HR Tech",
    filters: {
      industries: ["SaaS & Technology", "HR Tech & Staffing"],
      seniorities: ["Head of Department", "Director"],
      personas: ["HR & People Leaders"],
      geographies: ["North America", "Europe"],
    },
    notes: `We sell Refly, an employee referral automation tool for tech companies 100-1000 employees with active hiring plans. Pain: referrals are under 10% of hires because employees forget to share roles. Perfect-fit signals: hiring 10+ roles, raised funding in the last 18 months, expanding engineering hubs.`,
  },
];

export default function CampaignWizard({ user, navigate }: WizardProps) {
  const plan = { name: "Per search", aiLeadsPerCampaign: 75, csvLeadsPerCampaign: 5000, integrations: true };
  const previousTargeting = useRef<ReturnType<typeof buyerTargeting> | undefined>(undefined);

  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [buyerIcp, setBuyerIcp] = useState<BuyerIcp | null>(null);
  const [reviewIcp, setReviewIcp] = useState(false);
  const [filters, setFilters] = useState<CampaignFilters>(EMPTY_FILTERS);
  const [notes, setNotes] = useState("");
  const [customBuyingSignals, setCustomBuyingSignals] = useState("");
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* AI brief interpretation — the "write plain words, AI does the rest" flow */
  const [briefParsing, setBriefParsing] = useState(false);
  const [understood, setUnderstood] = useState<string | null>(null);

  // Step 2
  const [icp, setIcp] = useState<IcpAnalysisLocal | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  // Step 3
  const [sources, setSources] = useState<SourceKey[]>([]);
  const [aiCount, setAiCount] = useState(Math.min(10, plan.aiLeadsPerCampaign));
  const [integrationCount, setIntegrationCount] = useState(10);
  const [apolloHiring, setApolloHiring] = useState(false);
  const [parsed, setParsed] = useState<ParsedFile | null>(null);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [researchAfter, setResearchAfter] = useState(false);

  // Step 4
  const [launching, setLaunching] = useState(false);
  const [launchLog, setLaunchLog] = useState<string[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  /* First-run: carry the free research run's buyer brief into the wizard. */
  const handoffApplied = useRef(false);
  useEffect(() => {
    if (handoffApplied.current) return;
    const handoff = readResearchHandoff();
    if (!handoff) return;
    handoffApplied.current = true;
    setNotes((current) => current || handoff.brief);
    setName((current) => current || "First prospect search");
    setUnderstood("Your free research run is filled in below — adjust anything, then create the campaign.");
  }, []);

  const countOptions = [5, 10, 15, 25, 50, 75].filter((n) => n <= plan.aiLeadsPerCampaign);

  /* ---------------- AI brief interpretation ---------------- */

  /**
   * Send the plain-language description to the AI and let it derive the
   * targeting filters. Returns the merged filter set so callers created
   * before the async state update can still use it. Manual picks survive
   * a re-parse (results are merged, never wiped).
   */
  const runParse = useCallback(async (): Promise<CampaignFilters | null> => {
    if (notes.trim().length < 10) return null;
    setBriefParsing(true);
    setError(null);
    try {
      const res = await api.parseBrief(notes);
      const merged: CampaignFilters = {
        industries: [...new Set([...filters.industries, ...res.filters.industries])],
        seniorities: [...new Set([...filters.seniorities, ...res.filters.seniorities])],
        personas: [...new Set([...filters.personas, ...res.filters.personas])],
        geographies: [...new Set([...filters.geographies, ...res.filters.geographies])],
      };
      setFilters(merged);
      if (res.suggestedName && !name.trim()) setName(res.suggestedName);
      setUnderstood(res.understood || "Got it — your targeting has been updated from the description.");
      return merged;
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI could not read that — try adding a sentence about what you sell.");
      return null;
    } finally {
      setBriefParsing(false);
    }
  }, [notes, filters, name]);

  /* ---------------- step transitions ---------------- */

  async function goToStep2() {
    setError(null);
    if (!name.trim()) {
      setError("Give your campaign a name so you can find it later.");
      return;
    }
    if (reviewIcp) {
      setError("Confirm your ICP card, or continue with the existing targeting fields.");
      return;
    }
    if (!buyerIcp && !hasAnyFilter(filters) && notes.trim().length < 40) {
      setError(
        "Write a couple of sentences about what you sell in the brief box — or pick at least one targeting filter below."
      );
      return;
    }
    setCreating(true);
    try {
      /* If the user only wrote a brief and never picked filters, let the AI
         derive the targeting first — plain words in, structured plan out. */
      let effectiveFilters = filters;
      if (!buyerIcp && !hasAnyFilter(filters) && notes.trim().length >= 40) {
        const parsedFilters = await runParse();
        if (parsedFilters) effectiveFilters = parsedFilters;
      }

      const campaignBrief = [notes.trim(), customBuyingSignals.trim() ? `\n\nCUSTOM BUYING SIGNALS TO PRIORITIZE:\n${customBuyingSignals.trim()}` : ""].join("");
      const buyer = buyerIcp ? effectiveBuyer(buyerIcp, { filters: effectiveFilters, notes, signals: customBuyingSignals }) : undefined;
      let id = campaignId;
      if (campaignId) {
        /* Going back to Step 1 must UPDATE the campaign, not create a second
           one — the old code POSTed again and silently duplicated campaigns
           (burning the plan's active-campaign quota on the way). */
        const { campaign } = await api.updateCampaign(campaignId, { name: name.trim(), brief: campaignBrief, filters: effectiveFilters, buyerIcp: buyer });
        id = campaign.id;
      } else {
        const { campaign } = await api.createCampaign(name.trim(), campaignBrief, effectiveFilters, buyer);
        id = campaign.id;
        setCampaignId(campaign.id);
      }
      setStep(2);
      void runAnalyze(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save campaign");
    } finally {
      setCreating(false);
    }
  }

  const runAnalyze = useCallback(async (id: string) => {
    setAnalyzing(true);
    setError(null);
    try {
      const { icp } = await api.analyzeCampaign(id);
      setIcp(icp);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI analysis failed");
    } finally {
      setAnalyzing(false);
    }
  }, []);

  async function handleFile(file: File) {
    setParsing(true);
    setParseError(null);
    try {
      const result = await parseLeadFile(file);
      if (!result.mapping.name) {
        setParseError("Could not detect a name column. Map it manually below.");
      }
      setParsed(result);
    } catch (err) {
      setParsed(null);
      setParseError(err instanceof Error ? err.message : "Could not read the file");
    } finally {
      setParsing(false);
    }
  }

  function updateMapping(field: string, column: string | null) {
    setParsed((prev) => (prev ? { ...prev, mapping: { ...prev.mapping, [field]: column } } : prev));
  }

  /* Land on the first completed brief once research finishes (only while the
     user is still looking at this campaign). */
  async function landOnFirstBrief(id: string) {
    for (let attempt = 0; attempt < 20; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 4000));
      try {
        const { prospects } = await api.getCampaign(id);
        const ready = prospects.find((prospect) => prospect.briefJson && !prospect.briefPending);
        if (ready) {
          if (window.location.hash.startsWith(`#/app/campaigns/${id}`)) navigate(`#/app/prospects?open=${ready.id}`);
          return;
        }
      } catch {
        return;
      }
    }
  }

  async function launch() {
    if (!campaignId) return;
    setLaunching(true);
    setError(null);
    try {

      if (sources.includes("csv")) {
        if (parsed && parsed.mapping.name) {
          const rows = rowsToImport(parsed.rows, parsed.mapping as Record<string, string | null>);
          setLaunchLog((l) => [...l, `Importing ${rows.length} rows from your file…`]);
          const res = await api.importRows(campaignId, rows);
          setLaunchLog((l) => [...l, `Import done — ${res.inserted} added, ${res.duplicates} duplicates skipped.`]);
        } else {
          setLaunchLog((l) => [...l, "CSV skipped — no file mapped or name column missing."]);
        }
      }
      for (const provider of ["apollo", "lusha"] as const) {
        if (sources.includes(provider)) {
          setLaunchLog((l) => [...l, `Syncing leads from ${provider === "apollo" ? "Apollo" : "Lusha"}…`]);
          const res = await api.syncIntegration(campaignId, provider, integrationCount, provider === "apollo" && apolloHiring);
          setLaunchLog((l) => [...l, `${provider === "apollo" ? "Apollo" : "Lusha"} — ${res.inserted} of ${integrationCount} leads added.${res.warning ? " " + res.warning : ""}`]);
        }
      }
      let researchQueued = false;
      if (sources.includes("ai")) {
        await api.sourceLeads(campaignId, aiCount, researchAfter);
        researchQueued = researchAfter;
        setLaunchLog(l => [...l, "Searching for leads in the background."]);
      } else if (researchAfter) {
        await api.researchBatch(campaignId);
        researchQueued = true;
      }
      setLaunchLog((l) => [...l, "Campaign ready. Opening it now…"]);
      const campaignToOpen = campaignId;
      setTimeout(() => navigate(`#/app/campaigns/${campaignToOpen}`), 700);
      if (researchQueued) void landOnFirstBrief(campaignToOpen);
    } catch (err) {
      setLaunchLog((l) => [...l, `Warning: ${err instanceof Error ? err.message : "a source failed"}`]);
      setLaunchLog((l) => [...l, "Campaign created — you can retry that source from the campaign page."]);
      setError(err instanceof Error ? err.message : "Campaign saved. Retry the failed source.");
    } finally {
      setLaunching(false);
    }
  }

  const canProceed = sources.length > 0;

  const steps = [
    { n: 1, label: "Business brief" },
    { n: 2, label: "AI understanding" },
    { n: 3, label: "Lead sources" },
    { n: 4, label: "Launch" },
  ];

  return (
    <div className="mx-auto max-w-[860px] px-4 py-8 sm:px-8">
      <header className="workspace-banner workspace-enter flex items-center justify-between rounded-2xl border border-line p-5 sm:p-7">
        <div className="workspace-rings" aria-hidden="true"><i /><i /><i /></div>
        <div>
          <p className="mono-label">NEW CAMPAIGN</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Create a campaign for your next outreach</h1>
        </div>
        <Button variant="ghost" size="icon" aria-label="Close wizard" onClick={() => navigate("#/app/campaigns")}>
          <X className="h-4 w-4" />
        </Button>
      </header>

      {/* Stepper */}
      <ol className="wizard-progress mt-7 flex items-center gap-2 sm:gap-3" aria-label="Wizard progress">
        {steps.map((s, i) => (
          <li key={s.n} aria-current={step === s.n ? "step" : undefined} className="flex items-center gap-2 sm:gap-3">
            <div
              data-current={step === s.n}
              className={cn(
                "workspace-step flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs",
                step === s.n
                  ? "border-goldline bg-goldsoft text-gold"
                  : step > s.n
                    ? "border-goldline/50 text-gold/80"
                    : "border-line text-inkfaint"
              )}
            >
              <span className="font-mono">{step > s.n ? <Check className="h-3 w-3" /> : `0${s.n}`}</span>
              <span className={step === s.n ? "inline" : "sr-only sm:not-sr-only"}>{s.label}</span>
            </div>
            {i < steps.length - 1 && <div className={cn("h-px w-4 sm:w-8", step > s.n ? "bg-goldline" : "bg-line")} />}
          </li>
        ))}
      </ol>

      {error && (
        <div
          role="alert"
          className="mt-6 flex flex-wrap items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 flex-none" /> {error}
          </span>
          {error.toLowerCase().includes("upgrade") && (
            <Button size="sm" className="ml-auto" onClick={() => navigate("#/pricing")}>
              View plans <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      )}

      {/* ------------------------- STEP 1 ------------------------- */}
      {step === 1 && (
        <div className="workspace-enter glass mt-6 rounded-xl p-5 sm:p-6">
          <h2 className="font-semibold tracking-tight">Tell Meridian who to target</h2>
          <p className="mt-1 text-sm text-inkmuted">
            Describe what you sell and who buys it. Start with an example or write your own brief, then review the targeting filters.
          </p>

          <div className="mt-5">
            <WebsiteIcpCard confirmed={buyerIcp} onChange={setBuyerIcp} onReview={setReviewIcp} onConfirm={(value) => {
              const next = buyerTargeting(value);
              const filled = fillTargeting({ filters, notes, signals: customBuyingSignals }, next, previousTargeting.current);
              previousTargeting.current = next;
              setFilters(filled.filters);
              setNotes(filled.notes);
              setCustomBuyingSignals(filled.signals);
              setUnderstood(null);
              setBuyerIcp(value);
              if (!name.trim()) {
                const domain = value.website ? new URL(value.website).hostname.replace(/^www\./, "") : "";
                setName(domain ? `${domain} outreach`.slice(0, 120) : "New outbound campaign");
              }
            }} />
          </div>
          <div className="wizard-examples mt-5 flex flex-wrap gap-2" role="group" aria-label="Example briefs">
            {EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                type="button"
                aria-pressed={notes === ex.notes}
                onClick={() => {
                  if (!name.trim()) setName(`${ex.label} Outbound — ${new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" })}`);
                  setFilters({ ...EMPTY_FILTERS, ...ex.filters });
                  setNotes(ex.notes);
                  setUnderstood(null);
                }}
                className="rounded-full border border-line2 px-3.5 py-1.5 text-xs text-inkmuted transition-colors hover:border-goldline hover:text-gold focus-visible:outline-2 focus-visible:outline-ring"
              >
                <Sparkles className="mr-1.5 inline h-3 w-3 text-gold" />
                {ex.label}
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="camp-name">Campaign name</Label>
              <Input
                id="camp-name"
                className="border-line2 bg-ink/5"
                placeholder="e.g. Q1 Outbound — Series A SaaS, US East"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={120}
              />
            </div>

            {/* Primary input — a casual, plain-language brief. The AI interprets
                it and fills the targeting filters, so users never have to write
                a formal brief or hunt through dropdowns. */}
            <div className="rounded-lg border border-goldline/60 bg-goldsoft/30 p-3.5 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="camp-notes" className="flex items-center gap-2 text-sm">
                  <Sparkles className="h-3.5 w-3.5 flex-none text-gold" /> Your business brief
                </Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 flex-none border-goldline text-gold hover:bg-goldsoft"
                  onClick={() => void runParse()}
                  disabled={briefParsing || notes.trim().length < 10}
                >
                  {briefParsing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  {briefParsing ? "Reading…" : understood ? "Update targeting" : "Suggest targeting"}
                </Button>
              </div>
              <Textarea
                id="camp-notes"
                className="mt-3 min-h-[150px] border-line2 bg-background/70 leading-relaxed"
                placeholder={`Just write naturally, for example:\n\n"We sell CoilStack, usage-based billing for B2B SaaS companies between 20-500 people. Their CFOs are tired of billing surprises and failed payments. Best fits are Series A-C in the US or Europe, recently funded or hiring billing engineers."`}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={8000}
              />
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-inkfaint">
                  Helpful, not required: who it&apos;s for · the pain it solves · company sizes · regions · buying signals.
                </p>
                <p className="font-mono text-[10px] text-inkfaint">{notes.length} / 8000</p>
              </div>
              <div className="mt-4 space-y-2">
                <Label htmlFor="camp-buying-signals" className="flex items-center gap-2 text-sm font-medium">
                  <Signal className="h-3.5 w-3.5 text-gold" /> Custom buying signals
                  <span className="text-xs font-normal text-inkfaint">optional</span>
                </Label>
                <Textarea
                  id="camp-buying-signals"
                  className="min-h-[96px] border-line2 bg-background/70 leading-relaxed"
                  placeholder={`What should make an account worth calling now? For example:\n• Recently hired a new VP of Sales or CRO\n• Hiring 3+ SDRs or Account Executives\n• Announced a Salesforce migration or CRM replacement\n• Raised funding or expanded into a new market`}
                  value={customBuyingSignals}
                  onChange={(e) => setCustomBuyingSignals(e.target.value)}
                  maxLength={2500}
                />
                <p className="text-[11px] text-inkfaint">Meridian will use these triggers as research priorities and explain which evidence supports each opportunity.</p>
              </div>
              {understood && (
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-goldline/50 bg-background/60 px-3 py-2.5" role="status">
                  <Check className="mt-0.5 h-3.5 w-3.5 flex-none text-gold" />
                  <p className="text-xs leading-relaxed text-inkmuted">
                    <span className="font-medium text-gold">What the AI understood: </span>
                    {understood}
                  </p>
                </div>
              )}
            </div>

            {/* Structured targeting filters — auto-filled by the AI from the
                brief above; always visible and always editable. */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium tracking-tight">Targeting filters</p>
                {hasAnyFilter(filters) && (
                  <p className="text-[11px] text-inkfaint">{countFilters(filters)} selected — edit freely, they lock the AI to your picks.</p>
                )}
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FilterMultiSelect
                  label="Industries"
                  icon={<Building2 className="h-3.5 w-3.5" />}
                  options={FILTER_INDUSTRIES}
                  selected={filters.industries}
                  onChange={(v) => setFilters((f) => ({ ...f, industries: v }))}
                  placeholder="Any industry"
                />
                <FilterMultiSelect
                  label="Seniority levels"
                  icon={<Briefcase className="h-3.5 w-3.5" />}
                  options={FILTER_SENIORITIES}
                  selected={filters.seniorities}
                  onChange={(v) => setFilters((f) => ({ ...f, seniorities: v }))}
                  placeholder="CXOs, founders, VP, directors…"
                />
                <FilterMultiSelect
                  label="Target personas"
                  icon={<Users className="h-3.5 w-3.5" />}
                  options={FILTER_PERSONAS}
                  selected={filters.personas}
                  onChange={(v) => setFilters((f) => ({ ...f, personas: v }))}
                  placeholder="Any persona"
                />
                <FilterMultiSelect
                  label="Geographies"
                  icon={<MapPin className="h-3.5 w-3.5" />}
                  options={FILTER_GEOGRAPHIES}
                  selected={filters.geographies}
                  onChange={(v) => setFilters((f) => ({ ...f, geographies: v }))}
                  placeholder="Anywhere"
                />
              </div>

              {countFilters(filters) > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {[
                    ...filters.industries.map((v) => ({ group: "ind", v })),
                    ...filters.seniorities.map((v) => ({ group: "sen", v })),
                    ...filters.personas.map((v) => ({ group: "per", v })),
                    ...filters.geographies.map((v) => ({ group: "geo", v })),
                  ].map(({ group, v }) => (
                    <button
                      key={`${group}:${v}`}
                      type="button"
                      onClick={() =>
                        setFilters((f) => ({
                          ...f,
                          industries: group === "ind" ? f.industries.filter((x) => x !== v) : f.industries,
                          seniorities: group === "sen" ? f.seniorities.filter((x) => x !== v) : f.seniorities,
                          personas: group === "per" ? f.personas.filter((x) => x !== v) : f.personas,
                          geographies: group === "geo" ? f.geographies.filter((x) => x !== v) : f.geographies,
                        }))
                      }
                      className="group inline-flex max-w-full items-center gap-1 rounded-full border border-goldline bg-goldsoft px-2.5 py-1 text-[11px] text-gold transition-colors hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive focus-visible:outline-2 focus-visible:outline-ring"
                      aria-label={`Remove filter ${v}`}
                    >
                      <span className="truncate">{v}</span>
                      <X className="h-3 w-3 flex-none opacity-60 group-hover:opacity-100" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-inkfaint">
              {hasAnyFilter(filters)
                ? `${countFilters(filters)} targeting filter${countFilters(filters) === 1 ? "" : "s"} selected — AI stays locked to them.`
                : notes.trim().length >= 40
                  ? "The AI will read your brief and set the targeting for you."
                  : "Write what you sell above, or pick a filter — a couple of sentences is plenty."}
            </p>
            <Button onClick={() => void goToStep2()} disabled={creating || briefParsing}>
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <BrainCircuit className="h-4 w-4" />}
              {creating ? (hasAnyFilter(filters) ? "Saving…" : "Preparing targeting…") : "Save and review targeting"}
            </Button>
          </div>
        </div>
      )}

      {/* ------------------------- STEP 2 ------------------------- */}
      {step === 2 && (
        <div className="workspace-enter glass mt-6 rounded-xl p-5 sm:p-6">
          <h2 className="font-semibold tracking-tight">What the AI understood</h2>
          <p className="mt-1 text-sm text-inkmuted">
            This is the research plan Meridian will use to find and score your prospects — locked to your targeting filters. Re-run the
            analysis if something looks off, or go back and refine your filters.
          </p>

          {analyzing && (
            <div className="mt-8 flex flex-col items-center gap-3 py-10 text-center">
              <div className="relative">
                <BrainCircuit className="h-8 w-8 animate-pulse text-gold" />
                <span className="pulse-dot absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-gold" />
              </div>
              <p className="text-sm text-inkmuted">Reading your brief, mapping industries, titles, regions and buying signals…</p>
              <div className="shimmer h-1 w-48 rounded-full" />
            </div>
          )}

          {!analyzing && icp && (
            <div className="mt-6 space-y-5">
              {hasAnyFilter(filters) && (
                <div className="rounded-lg border border-goldline/50 bg-goldsoft/40 px-3.5 py-2.5">
                  <p className="mono-label text-[9.5px] text-gold">LOCKED TO YOUR FILTERS</p>
                  <p className="mt-1 text-xs leading-relaxed text-gold/90">
                    {[...filters.industries, ...filters.seniorities, ...filters.personas, ...filters.geographies].join(" · ")}
                  </p>
                </div>
              )}
              <IcpBlock icon={<Briefcase className="h-3.5 w-3.5" />} label="WHAT YOU SELL" text={icp.productSummary} />
              <IcpBlock icon={<Building2 className="h-3.5 w-3.5" />} label="MARKET" text={icp.marketSummary} />
              <ChipsBlock label="TARGET INDUSTRIES" items={icp.targetIndustries} />
              <ChipsBlock label="DECISION MAKER TITLES" items={icp.targetTitles} />
              <ChipsBlock label="REGIONS" items={icp.targetRegions} />
              <IcpBlock icon={<Building2 className="h-3.5 w-3.5" />} label="COMPANY SIZE" text={icp.companySize} />
              <ChipsBlock label="BUYING SIGNALS TO WATCH" items={icp.buyingSignals} gold />
              <ChipsBlock label="PAINS YOU SOLVE" items={icp.painPoints} />
              <IcpBlock icon={<Zap className="h-3.5 w-3.5" />} label="PITCH ANGLE" text={icp.pitchAngle} />
              <ChipsBlock label="DISCOVERY QUESTIONS" items={icp.discoveryQuestions} />
            </div>
          )}

          <div className="mt-6 flex items-center justify-between">
            <Button variant="ghost" onClick={() => setStep(1)} disabled={analyzing || launching}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <div className="flex gap-2">
              {!analyzing && campaignId && (
                <Button variant="outline" className="border-line2" onClick={() => void runAnalyze(campaignId)}>
                  {icp ? "Re-analyze" : "Try analysis again"}
                </Button>
              )}
              <Button onClick={() => setStep(3)} disabled={analyzing || !icp}>
                <ArrowRight className="h-4 w-4" /> This looks right
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------- STEP 3 ------------------------- */}
      {step === 3 && (
        <div className="workspace-enter mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-semibold tracking-tight">Add your prospects</h2>
              <p className="mt-1 text-sm text-inkmuted">Import your existing list or use your Apollo / Lusha API key. Web discovery is optional. Adding leads uses no research briefs; run research separately to get fit reasoning, sources and an email draft.</p>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox id="research-after" checked={researchAfter} onCheckedChange={(v) => setResearchAfter(v === true)} />
              <Label htmlFor="research-after" className="text-xs text-inkmuted">
                Also research after import (1 brief per lead)
              </Label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* AI sourcing */}
            <SourceCard
              icon={<Globe className="h-4 w-4" />}
              title="Optional AI web discovery"
              badge={`${plan.name} limit: ${plan.aiLeadsPerCampaign}`}
              description="Discover additional companies and decision-makers from public web sources when you need to expand a list. This is optional — use your own list, Apollo or Lusha as the primary sources."
              selected={sources.includes("ai")}
              onToggle={() => toggleSource("ai")}
            >
              <div className="mt-3 flex items-center gap-3">
                <Label className="text-xs text-inkfaint" htmlFor="ai-count">
                  Leads
                </Label>
                <Select value={String(aiCount)} onValueChange={(v) => setAiCount(Number(v))}>
                  <SelectTrigger id="ai-count" className="h-8 w-[100px] border-line2 bg-ink/5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(countOptions.length ? countOptions : [Math.max(1, plan.aiLeadsPerCampaign)]).map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </SourceCard>

            {/* CSV upload */}
            <SourceCard
              icon={<Upload className="h-4 w-4" />}
              title="Upload CSV / Excel"
              badge={`limit ${plan.csvLeadsPerCampaign} rows`}
              description="Use a list you already have. Only Prospect Name and Company Name are required."
              selected={sources.includes("csv")}
              onToggle={() => toggleSource("csv")}
            >
              <div className="mt-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFile(f);
                  }}
                  aria-label="Lead list file upload"
                />
                {!parsed ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-line2 px-3 py-5 text-xs text-inkmuted transition-colors hover:border-goldline hover:text-gold focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {parsing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
                    {parsing ? "Reading file…" : "Choose .csv / .xlsx / .xls"}
                  </button>
                ) : (
                  <div className="rounded-lg border border-line p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-gold">
                        <Check className="h-3 w-3" /> {parsed.rows.length} rows, {parsed.headers.length} columns
                      </span>
                      <button type="button" className="text-inkfaint underline-offset-2 hover:underline" onClick={() => fileInputRef.current?.click()}>
                        Replace
                      </button>
                    </div>
                    <div className="mt-2.5 space-y-1.5">
                      {(["name", "company", "email", "phone"] as const).map((field) => (
                        <div key={field} className="flex items-center gap-2">
                          <span className="w-28 flex-none text-[11px] text-inkfaint">{{ name: "Prospect name", company: "Company name", email: "Email", phone: "Phone number" }[field]}</span>
                          <Select value={parsed.mapping[field] || ""} onValueChange={(v) => updateMapping(field, v === "skip" ? null : v)}>
                            <SelectTrigger className="h-7 flex-1 border-line2 bg-ink/5 text-xs">
                              <SelectValue placeholder="Map column…" />
                            </SelectTrigger>
                            <SelectContent>
                              {(field === "email" || field === "phone") && <SelectItem value="skip">Not in file</SelectItem>}
                              {parsed.headers.map((h) => (
                                <SelectItem key={h} value={h}>
                                  {h}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      ))}
                    </div>
                    {parsed.mapping.name && (
                      <p className="mt-2 font-mono text-[10px] text-inkfaint">
                        sample: {parsed.rows[0]?.[parsed.mapping.name]} — {parsed.mapping.company ? parsed.rows[0]?.[parsed.mapping.company] : "?"}
                      </p>
                    )}
                  </div>
                )}
                {parseError && <p className="mt-2 text-xs text-destructive">{parseError}</p>}
              </div>
            </SourceCard>

            {/* Apollo */}
            <SourceCard
              icon={<Database className="h-4 w-4" />}
              title="Apollo.io"
              badge={user.hasApollo ? "key connected" : "needs API key"}
              description="Search current roles using your ICP. Importing named prospects uses Apollo enrichment credits."
              selected={sources.includes("apollo")}
              onToggle={() => toggleSource("apollo")}
              disabled={!plan.integrations}
            >
              <p className="mt-3 text-xs text-inkmuted">
                {user.hasApollo ? "Your key is connected in Integrations." : "Connect your Apollo key in Integrations first."}
              </p>
            </SourceCard>

            {/* Lusha */}
            <SourceCard
              icon={<Database className="h-4 w-4" />}
              title="Lusha"
              badge={user.hasLusha ? "key connected" : "needs API key"}
              description="Pull verified dials and emails with your Lusha credits (BYOK)."
              selected={sources.includes("lusha")}
              onToggle={() => toggleSource("lusha")}
              disabled={!plan.integrations}
            >
              <p className="mt-3 text-xs text-inkmuted">
                {user.hasLusha ? "Your key is connected in Integrations." : "Connect your Lusha key in Integrations first."}
              </p>
            </SourceCard>
          </div>

          {(sources.includes("apollo") || sources.includes("lusha")) && (
            <div className="glass flex items-center gap-4 rounded-xl p-4">
              <Label className="text-xs text-inkfaint" htmlFor="int-count">
                Leads per provider
              </Label>
              <Select value={String(integrationCount)} onValueChange={(v) => setIntegrationCount(Number(v))}>
                <SelectTrigger id="int-count" className="h-8 w-[100px] border-line2 bg-ink/5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 25 }, (_, index) => index + 1).map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {sources.includes("apollo") && (
                <label className="flex items-center gap-2 text-xs">
                  <Checkbox checked={apolloHiring} onCheckedChange={(value) => setApolloHiring(value === true)} />
                  Only companies with recent active job postings
                </label>
              )}
              {!plan.integrations && <p className="text-xs text-destructive">Apollo &amp; Lusha integrations are available on Solo, Team and Scale — view plans to request access.</p>}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <Button variant="ghost" onClick={() => setStep(2)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button
              onClick={() => setStep(4)}
              disabled={!canProceed || (sources.includes("csv") && (!parsed || !parsed.mapping.name))}
              aria-label="Continue to review and launch"
            >
              <ArrowRight className="h-4 w-4" /> {sources.includes("csv") && !parsed?.mapping.name ? "Map the name column to continue" : "Review & launch"}
            </Button>
          </div>
        </div>
      )}

      {/* ------------------------- STEP 4 ------------------------- */}
      {step === 4 && (
        <div className="workspace-enter glass mt-6 rounded-xl p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-semibold tracking-tight">
            <Rocket className="h-4 w-4 text-gold" /> Ready to launch
          </h2>
          {campaignId && <SellerKnowledge campaignId={campaignId} offer={icp?.productSummary} pains={icp?.painPoints} titles={icp?.targetTitles}/>}
          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-line pb-3">
              <dt className="text-inkmuted">Campaign</dt>
              <dd className="text-right font-medium">{name}</dd>
            </div>
            {countFilters(filters) > 0 && (
              <div className="flex justify-between gap-4 border-b border-line pb-3">
                <dt className="text-inkmuted">Targeting</dt>
                <dd className="max-w-[60%] text-right text-inkmuted">
                  {[...filters.industries.slice(0, 2), ...filters.personas.slice(0, 2), ...filters.geographies.slice(0, 2)].join(" · ")}
                  {countFilters(filters) > 6 ? " …" : ""}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-4 border-b border-line pb-3">
              <dt className="text-inkmuted">ICP</dt>
              <dd className="max-w-[60%] text-right text-inkmuted">{icp?.targetIndustries.join(", ")} · {icp?.targetTitles.slice(0, 3).join(", ")}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-line pb-3">
              <dt className="text-inkmuted">Lead sources</dt>
              <dd className="text-right">
                {sources.includes("ai") && <span className="mr-2">Web discovery · {aiCount}</span>}
                {sources.includes("csv") && <span className="mr-2">CSV · {parsed?.rows.length || 0} rows</span>}
                {sources.includes("apollo") && <span className="mr-2">Apollo · {integrationCount}</span>}
                {sources.includes("lusha") && <span>Lusha · {integrationCount}</span>}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-inkmuted">Deep research</dt>
              <dd>{researchAfter ? "Yes — every lead gets a call brief" : "No — briefs on demand"}</dd>
            </div>
          </dl>

          {launchLog.length > 0 && (
            <div className="mt-5 max-h-40 overflow-y-auto rounded-lg border border-line bg-ink/[0.05] p-3.5 font-mono text-[11px] leading-relaxed text-inkmuted">
              {launchLog.map((l, i) => (
                <p key={i} className="flex items-center gap-2">
                  <Check className="h-3 w-3 flex-none text-gold" /> {l}
                </p>
              ))}
            </div>
          )}

          <div className="mt-6 flex items-center justify-between">
            <Button variant="ghost" onClick={() => setStep(3)} disabled={launching}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button onClick={() => void launch()} disabled={launching}>
              {launching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
              {launching ? "Launching…" : "Launch campaign"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );

  function toggleSource(key: SourceKey) {
    setSources((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }
}

/* ---------------- pieces ---------------- */

function SourceCard({
  icon,
  title,
  badge,
  description,
  selected,
  onToggle,
  children,
  disabled,
}: {
  icon: React.ReactNode;
  title: string;
  badge: string;
  description: string;
  selected: boolean;
  onToggle: () => void;
  children?: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      onClick={disabled ? undefined : onToggle}
      onKeyDown={(e) => {
        if (disabled) return;
        if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
          e.preventDefault();
          onToggle();
        }
      }}
      aria-pressed={selected}
      className={cn(
        "cursor-pointer rounded-xl border p-4 text-left transition-all focus-visible:outline-2 focus-visible:outline-ring",
        selected ? "border-goldline bg-goldsoft" : "border-line hover:border-line2",
        disabled && "cursor-not-allowed opacity-50"
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg border", selected ? "border-goldline bg-goldsoft text-gold" : "border-line2 bg-ink/5 text-inkmuted")}>
            {icon}
          </div>
          <p className="font-medium tracking-tight">{title}</p>
        </div>
        <div
          className={cn(
            "flex h-5 w-5 items-center justify-center rounded-md border",
            selected ? "border-gold bg-gold text-[var(--on-gold)]" : "border-line2"
          )}
        >
          {selected && <Check className="h-3.5 w-3.5" />}
        </div>
      </div>
      <p className="mt-2.5 text-xs leading-relaxed text-inkmuted">{description}</p>
      <Badge variant="outline" className="mt-2.5 border-line font-mono text-[9px] uppercase tracking-wider text-inkfaint">
        {badge}
      </Badge>
      {children && (
        <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          {children}
        </div>
      )}
    </div>
  );
}

function IcpBlock({ icon, label, text }: { icon: React.ReactNode; label: string; text: string }) {
  return (
    <div>
      <p className="mono-label flex items-center gap-2 text-[9.5px]">
        <span className="text-gold">{icon}</span> {label}
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-inkmuted">{text}</p>
    </div>
  );
}

function ChipsBlock({ label, items, gold }: { label: string; items: string[]; gold?: boolean }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <p className="mono-label flex items-center gap-2 text-[9.5px]">
        <span className="text-gold">
          {gold ? <Signal className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
        </span>
        {label}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {items.map((item) => (
          <Badge
            key={item}
            variant="outline"
            className={cn("text-[11px] font-normal", gold ? "border-goldline bg-goldsoft text-gold" : "border-line2 text-inkmuted")}
          >
            {item}
          </Badge>
        ))}
      </div>
    </div>
  );
}
