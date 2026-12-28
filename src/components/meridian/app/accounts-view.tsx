"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Building2, Check, Copy, ExternalLink, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, ScoreChip, Spinner } from "@/components/meridian/app/ui-bits";
import { outcomeLabels } from "@/lib/campaign-intelligence";
import { safePublicUrl } from "@/lib/prospect-view";
import { cn } from "@/lib/utils";

type CompanyRow = {
  key: string; name: string; domain: string; website: string | null;
  people: number; researched: number; contacted: number; meetings: number;
  hot: number; avgScore: number;
};

type PersonRow = {
  id: string; name: string; title: string | null; company: string | null;
  email: string | null; phone: string | null; website: string | null; linkedinUrl: string | null;
  score: number; tier: string; status: string; outcome: string | null;
  briefPending: boolean; recentSignal: { headline?: string } | null; followUpAt: string | null;
  campaignId: string; campaignName: string; suppressed: boolean;
};

const STATUS_LABELS: Record<string, string> = {
  new: "New",
  researching: "Researching",
  researched: "Researched",
  contacted: "Contacted",
  qualified: "Qualified",
  archived: "Archived",
  meeting: "Meeting booked",
};

/** "https://www.acme.com/about" → "acme.com"; bare words stay as typed. */
function cleanSite(value: string): string {
  const raw = value.trim().toLowerCase();
  if (!raw) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return raw.replace(/^www\./, "");
  }
}

function CopyChip({ value, icon }: { value: string; icon?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1400);
        } catch {
          /* clipboard unavailable */
        }
      }}
      title={`Copy ${value}`}
      className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-line bg-bgbg px-2 py-1 text-[11.5px] text-inkmuted transition-colors hover:border-line2 hover:bg-white hover:text-ink"
    >
      {copied ? <Check className="size-3 flex-none text-[var(--pos)]" /> : <span className="flex-none text-inkfaint">{icon ?? <Copy className="size-3" />}</span>}
      <span className="truncate">{copied ? "Copied" : value}</span>
    </button>
  );
}

/**
 * Accounts: companies across the workspace grouped by website domain.
 * Paste a company website to see every matched person in one place.
 */
export default function AccountsView({ navigate, site }: { navigate: (hash: string) => void; site: string | null }) {
  const [query, setQuery] = useState(site ?? "");
  const [companies, setCompanies] = useState<CompanyRow[] | null>(null);
  const [detail, setDetail] = useState<{ company: CompanyRow | null; prospects: PersonRow[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuery(site ?? "");
  }, [site]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const url = site
      ? `/api/accounts?website=${encodeURIComponent(site)}`
      : "/api/accounts";
    try {
      const data = await fetch(url, { cache: "no-store" }).then(async (response) => {
        if (!response.ok) throw new Error("Could not load accounts.");
        return response.json() as Promise<{ companies?: CompanyRow[]; company?: CompanyRow | null; prospects?: PersonRow[] }>;
      });
      if (site) setDetail({ company: data.company ?? null, prospects: data.prospects ?? [] });
      else setCompanies(data.companies ?? []);
    } catch {
      setError("Could not load accounts. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [site]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const submit = useCallback(
    (event: React.FormEvent) => {
      event.preventDefault();
      const cleaned = cleanSite(query);
      if (!cleaned) return;
      navigate(cleaned === (site ?? "") ? window.location.hash : `#/app/accounts?site=${encodeURIComponent(cleaned)}`);
    },
    [query, navigate, site],
  );

  return (
    <div className="desk-page">
      <div className="desk-page-header">
        <div>
          <p className="mono-label">Company view</p>
          <h1 className="mt-1 text-[24px] font-bold tracking-[-0.025em] text-ink">Accounts</h1>
          <p className="mt-1 text-sm text-inkmuted">
            Every company in your workspace, grouped by website. Paste a company website to see the people you already have on it.
          </p>
        </div>
        <form onSubmit={submit} className="flex w-full max-w-sm items-center gap-2">
          <label className="relative min-w-0 flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-inkghost" />
            <Input
              className="h-10 rounded-lg border-line bg-white pl-9 text-[13px]"
              type="text"
              inputMode="url"
              placeholder="acme.com or https://acme.com"
              aria-label="Company website"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <Button type="submit" className="h-10 flex-none rounded-lg px-4 text-[13px] font-semibold shadow-sm" disabled={!cleanSite(query)}>
            Find people
          </Button>
        </form>
      </div>

      {error && (
        <div className="ws-card mt-3 py-10 text-center" role="alert">
          <p className="mb-3">{error}</p>
          <Button variant="outline" onClick={() => void load()}>Retry</Button>
        </div>
      )}

      {!error && loading && (
        <div className="flex justify-center py-16">
          <Spinner className="text-gold" />
        </div>
      )}

      {!error && !loading && site && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => navigate("#/app/accounts")}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-inkmuted transition-colors hover:text-ink"
          >
            <ArrowLeft className="size-3.5" /> All companies
          </button>

          {!detail?.company ? (
            <EmptyState
              icon={<Building2 className="h-5 w-5" />}
              title={`No people matched ${site}`}
              description="No lead in your workspace carries this website domain. Import people for it into a campaign, or run a target-account search inside a campaign to source them."
              action={
                <Button onClick={() => navigate("#/app/campaigns")}>
                  <Users className="h-4 w-4" /> Open campaigns
                </Button>
              }
            />
          ) : (
            <>
              <div className="ws-card mt-3 p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="grid size-9 flex-none place-items-center rounded-lg border border-line bg-bg2 text-gold">
                    <Building2 className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-[16px] font-semibold tracking-tight text-ink">{detail.company.name}</h2>
                    <p className="truncate font-mono text-[11px] text-inkfaint">{detail.company.domain}</p>
                  </div>
                  {safePublicUrl(detail.company.website) && (
                    <a
                      href={safePublicUrl(detail.company.website) ?? "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[12px] text-inkmuted underline-offset-2 hover:text-ink hover:underline"
                    >
                      Website <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {[
                    { label: "People", value: detail.company.people },
                    { label: "Researched", value: detail.company.researched },
                    { label: "Contacted", value: detail.company.contacted },
                    { label: "Meetings", value: detail.company.meetings },
                    { label: "Avg score", value: detail.company.avgScore || "—" },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-lg border border-line bg-panel px-3 py-2.5">
                      <p className="mono-label">{stat.label}</p>
                      <p className="mt-1 text-base font-semibold tabular-nums text-ink">{stat.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="ws-card mt-3 divide-y divide-line">
                {detail.prospects.length === 0 ? (
                  <p className="py-8 text-center text-[12.5px] text-inkmuted">No people on file for this company yet.</p>
                ) : (
                  detail.prospects.map((person) => (
                    <div
                      key={person.id}
                      className={cn(
                        "flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[#f9fafb] sm:px-5",
                        person.suppressed && "opacity-60",
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-[13.5px] font-semibold tracking-tight text-ink">{person.name}</span>
                          <ScoreChip score={person.score} />
                          <span className="rounded border border-line bg-bgbg px-1.5 py-0.5 text-[10px] font-medium text-inkmuted">
                            {STATUS_LABELS[person.status] ?? person.status}
                          </span>
                          {person.outcome && (
                            <span className="rounded border border-line bg-bgbg px-1.5 py-0.5 text-[10px] font-medium text-inkmuted">
                              {outcomeLabels[person.outcome as keyof typeof outcomeLabels] ?? person.outcome}
                            </span>
                          )}
                          {person.suppressed && (
                            <span className="rounded border border-destructive/40 bg-destructive/10 px-1.5 py-0.5 text-[10px] font-semibold text-destructive">
                              Do not contact
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate pl-0.5 text-[12px] text-inkmuted">
                          {[person.title, person.campaignName].filter(Boolean).join(" · ") || "Role unavailable"}
                          {person.recentSignal?.headline ? ` · ${person.recentSignal.headline}` : ""}
                        </p>
                      </div>
                      <div className="flex flex-none flex-wrap items-center gap-1.5">
                        {person.email && <CopyChip value={person.email} />}
                        {person.phone && <CopyChip value={person.phone} />}
                        {safePublicUrl(person.linkedinUrl) && (
                          <a
                            href={safePublicUrl(person.linkedinUrl) ?? "#"}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-line bg-bgbg px-2 py-1 text-[11.5px] text-inkmuted transition-colors hover:border-line2 hover:bg-white hover:text-ink"
                          >
                            LinkedIn <ExternalLink className="size-2.5 text-inkfaint" />
                          </a>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-lg border-line2 bg-panel px-2.5 text-xs font-semibold hover:bg-goldsoft hover:text-gold2"
                          onClick={() => navigate(`#/app/prospects?open=${encodeURIComponent(person.id)}`)}
                        >
                          Open brief <ArrowUpRight className="h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      )}

      {!error && !loading && !site && companies && (
        companies.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-5 w-5" />}
            title="No companies yet"
            description="Companies appear here as soon as your leads carry a company name or website. Add leads to a campaign to get started."
            action={
              <Button onClick={() => navigate("#/app/campaigns")}>
                <Users className="h-4 w-4" /> Go to campaigns
              </Button>
            }
          />
        ) : (
          <>
            <div className="ws-summary-strip">
              <div className="glass p-3.5">
                <p className="mono-label">Companies</p>
                <p className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-ink">{companies.length}</p>
              </div>
              <div className="glass p-3.5">
                <p className="mono-label">People on file</p>
                <p className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-ink">
                  {companies.reduce((sum, c) => sum + c.people, 0).toLocaleString()}
                </p>
              </div>
              <div className="glass p-3.5">
                <p className="mono-label">With meetings</p>
                <p className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-ink">
                  {companies.filter((c) => c.meetings > 0).length}
                </p>
              </div>
            </div>

            <div className="ws-card mt-3 divide-y divide-line">
              {companies.map((company) => (
                <button
                  key={company.key}
                  type="button"
                  onClick={() => navigate(`#/app/accounts?site=${encodeURIComponent(company.key)}`)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#f9fafb] sm:px-5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="grid size-6 flex-none place-items-center rounded-md border border-line bg-bg2 text-inkfaint">
                        <Building2 className="size-3" />
                      </span>
                      <span className="truncate text-[13.5px] font-semibold tracking-tight text-ink">{company.name}</span>
                      {company.hot > 0 && (
                        <span className="rounded border border-goldline bg-goldsoft px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-gold2">
                          {company.hot} hot
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate pl-8 font-mono text-[11px] text-inkfaint">{company.domain}</span>
                  </span>
                  <span className="flex flex-none items-center gap-4 text-[12px] tabular-nums text-inkmuted sm:gap-6">
                    {[
                      { label: "People", value: company.people },
                      { label: "Researched", value: company.researched },
                      { label: "Contacted", value: company.contacted },
                      { label: "Meetings", value: company.meetings },
                      { label: "Score", value: company.avgScore || "—" },
                    ].map((stat) => (
                      <span key={stat.label} className="text-center">
                        <span className="block font-semibold text-ink">{stat.value}</span>
                        <span className="block text-[10px] text-inkfaint">{stat.label}</span>
                      </span>
                    ))}
                    <ArrowUpRight className="size-3.5 flex-none text-inkghost" />
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-inkfaint">
              People marked “Do not contact” stay listed for context but are never surfaced in call queues.
            </p>
          </>
        )
      )}
    </div>
  );
}
