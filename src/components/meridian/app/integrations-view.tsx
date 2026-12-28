"use client";

import { ChatGptMcpCard } from "@/components/meridian/connect/chatgpt-mcp-card";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  Plug, Check, Loader2, KeyRound, ExternalLink, ShieldCheck, Globe, Upload, Database,
  Boxes, Cloud, Workflow, ArrowUpRight, ChevronDown, CheckCircle2, AlertCircle, ClipboardPaste, Copy, Clock3, Flame,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Spinner } from "@/components/meridian/app/ui-bits";
import { api, type UserDto, type CrmSyncDto, type DeliverabilityDto, type DnsRecordDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

interface IntegrationState {
  apollo: { connected: boolean; keyMasked: string | null };
  lusha: { connected: boolean; keyMasked: string | null };
}

type CrmProvider = "hubspot" | "salesforce" | "pipedrive";
type DeliverabilityCheck = "spf" | "dkim" | "dmarc";

interface CrmProviderMeta {
  key: CrmProvider;
  name: string;
  blurb: string;
  icon: React.ReactNode;
  iconCls: string;
}

const CRM_PROVIDERS: CrmProviderMeta[] = [
  {
    key: "hubspot",
    name: "HubSpot",
    blurb: "Sync researched, scored contacts into the HubSpot contact object with Meridian's default field mapping.",
    icon: <Boxes className="h-4 w-4" />,
    iconCls: "border-line2 text-[#ff7a59]",
  },
  {
    key: "salesforce",
    name: "Salesforce",
    blurb: "Push leads into Salesforce (standard Lead and Contact fields) from any researched campaign.",
    icon: <Cloud className="h-4 w-4" />,
    iconCls: "border-line2 text-[color:var(--amber)]",
  },
  {
    key: "pipedrive",
    name: "Pipedrive",
    blurb: "Create and update Pipedrive persons so your pipeline stays current without manual entry.",
    icon: <Workflow className="h-4 w-4" />,
    iconCls: "border-goldline text-gold",
  },
];

const DELIVERABILITY_CHECKS: { key: DeliverabilityCheck; label: string; description: string }[] = [
  { key: "spf", label: "SPF", description: "Authorizes Meridian to send email on behalf of your domain" },
  { key: "dkim", label: "DKIM", description: "Cryptographically signs every outgoing sequence email" },
  { key: "dmarc", label: "DMARC", description: "Tells inboxes what to do with unauthenticated mail" },
];

const CHECK_LABELS: Record<DeliverabilityCheck, string> = { spf: "SPF", dkim: "DKIM", dmarc: "DMARC" };

const WARMUP_DAYS = 14;
const WARMUP_SCHEDULE = "Week 1: 20 emails/day · Week 2: 50/day · Week 3: 120/day · Week 4: 250/day, then full volume";

function relativeTime(iso: string | null): string {
  if (!iso) return "never";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "never";
  const diff = Date.now() - then;
  if (diff < 45_000) return "just now";
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function IntegrationsView({ user, onUserUpdated, providersOnly = false }: { user: UserDto; onUserUpdated: (u: UserDto) => void; providersOnly?: boolean }) {
  const { toast } = useToast();
  const [state, setState] = useState<IntegrationState | null>(null);
  const [apolloKey, setApolloKey] = useState("");
  const [lushaKey, setLushaKey] = useState("");
  const [savingApollo, setSavingApollo] = useState(false);
  const [savingLusha, setSavingLusha] = useState(false);
  const [providerErrors, setProviderErrors] = useState<Partial<Record<"apollo" | "lusha", string>>>({});

  /* CRM + deliverability state */
  const [syncs, setSyncs] = useState<CrmSyncDto[]>([]);
  const [deliv, setDeliv] = useState<DeliverabilityDto | null>(null);
  const [syncLoaded, setSyncLoaded] = useState(false);
  const [crmBusy, setCrmBusy] = useState<Partial<Record<CrmProvider, string>>>({});
  const [domainInput, setDomainInput] = useState("");
  const [savingDomain, setSavingDomain] = useState(false);
  const [verifying, setVerifying] = useState<DeliverabilityCheck | null>(null);
  const [startingWarmup, setStartingWarmup] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.getIntegrations();
      setState(res.integrations);
      onUserUpdated(res.user);
    } catch {
      /* ignore */
    }
  }, [onUserUpdated]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadSyncData = useCallback(async () => {
    try {
      const [crmRes, delivRes] = await Promise.all([api.getCrm(), api.getDeliverability()]);
      setSyncs(crmRes.syncs);
      setDeliv(delivRes);
    } catch (err) {
      toast({
        title: "Could not load CRM & deliverability data",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSyncLoaded(true);
    }
  }, [toast]);

  useEffect(() => {
    if (!providersOnly) void loadSyncData();
  }, [loadSyncData, providersOnly]);

  async function save(provider: "apollo" | "lusha") {
    const setter = provider === "apollo" ? setSavingApollo : setSavingLusha;
    const key = (provider === "apollo" ? apolloKey : lushaKey).trim();
    if (!key || key.length > 200 || /\s/.test(key)) {
      setProviderErrors((previous) => ({ ...previous, [provider]: "Paste just the API key, without spaces or line breaks." }));
      return;
    }
    setProviderErrors((previous) => ({ ...previous, [provider]: undefined }));
    setter(true);
    try {
      const res = await api.saveIntegrations(provider === "apollo" ? { apolloKey: key } : { lushaKey: key });
      setState(res.integrations);
      onUserUpdated(res.user);
      if (provider === "apollo") setApolloKey("");
      else setLushaKey("");
    } catch (error) {
      setProviderErrors((previous) => ({
        ...previous, [provider]: error instanceof Error ? error.message : "Could not save the API key.",
      }));
    } finally {
      setter(false);
    }
  }

  /* ---------------- CRM handlers ---------------- */

  function applySync(sync: CrmSyncDto) {
    setSyncs((prev) => {
      const idx = prev.findIndex((s) => s.provider === sync.provider);
      if (idx === -1) return [...prev, sync];
      const next = [...prev];
      next[idx] = sync;
      return next;
    });
  }

  function setBusy(provider: CrmProvider, action: string | null) {
    setCrmBusy((prev) => {
      const next = { ...prev };
      if (action) next[provider] = action;
      else delete next[provider];
      return next;
    });
  }

  async function connectCrm(provider: CrmProvider) {
    setBusy(provider, "connect");
    try {
      const res = await api.saveCrm(provider, { connected: true });
      applySync(res.sync);
      toast({
        title: `${provider === "hubspot" ? "HubSpot" : provider === "salesforce" ? "Salesforce" : "Pipedrive"} connected`,
        description: "OAuth simulated — push researched contacts whenever you are ready.",
      });
    } catch (err) {
      toast({ title: "Could not connect CRM", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBusy(provider, null);
    }
  }

  async function disconnectCrm(provider: CrmProvider) {
    setBusy(provider, "disconnect");
    try {
      const res = await api.saveCrm(provider, { connected: false });
      applySync(res.sync);
      toast({ title: "CRM disconnected", description: "Auto-sync and manual pushes are paused for this provider." });
    } catch (err) {
      toast({ title: "Could not disconnect CRM", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBusy(provider, null);
    }
  }

  async function toggleAutoSync(provider: CrmProvider, on: boolean) {
    setBusy(provider, "autosync");
    try {
      const res = await api.saveCrm(provider, { autoSync: on });
      applySync(res.sync);
      toast({
        title: on ? "Auto-sync enabled" : "Auto-sync disabled",
        description: on ? "Researched leads will push to this CRM nightly." : "Nightly pushes paused for this provider.",
      });
    } catch (err) {
      toast({ title: "Could not update auto-sync", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBusy(provider, null);
    }
  }

  async function pushCrm(provider: CrmProvider) {
    const name = provider === "hubspot" ? "HubSpot" : provider === "salesforce" ? "Salesforce" : "Pipedrive";
    setBusy(provider, "push");
    try {
      const res = await api.pushCrm(provider);
      applySync(res.sync);
      toast({
        title: `Pushed ${res.pushed} contacts to ${name}`,
        description: res.pushed === 0 ? "No researched contacts yet — research leads first, then push." : "Mapping: Name, Company, Title, Email, Meridian score.",
      });
    } catch (err) {
      toast({ title: `Could not push to ${name}`, description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBusy(provider, null);
    }
  }

  /* ---------------- Deliverability handlers ---------------- */

  async function saveDomain() {
    const domain = domainInput.trim();
    if (!domain) return;
    setSavingDomain(true);
    try {
      const res = await api.saveDeliverabilityDomain(domain);
      setDeliv(res.deliverability);
      toast({
        title: "Sending domain updated — re-verify DNS records",
        description: "All previous verifications were reset for the new domain.",
      });
    } catch (err) {
      toast({ title: "Could not save domain", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setSavingDomain(false);
    }
  }

  async function copyRecordValue(record: DnsRecordDto) {
    try {
      await navigator.clipboard.writeText(record.value);
      toast({ title: "Copied", description: `${record.type} record value copied to your clipboard.` });
    } catch {
      toast({ title: "Copy failed", description: "Clipboard is unavailable in this browser.", variant: "destructive" });
    }
  }

  async function verifyCheck(check: DeliverabilityCheck) {
    setVerifying(check);
    try {
      const res = await api.verifyDeliverability(check);
      setDeliv(res.deliverability);
      toast({ title: `${CHECK_LABELS[check]} verified — record found and valid`, description: "Simulated DNS lookup completed." });
    } catch (err) {
      toast({ title: `Could not verify ${CHECK_LABELS[check]}`, description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setVerifying(null);
    }
  }

  async function startWarmup() {
    setStartingWarmup(true);
    try {
      const res = await api.startWarmup();
      setDeliv(res.deliverability);
      toast({ title: "Warmup started — volume ramps over 14 days", description: "Keep daily sending consistent while the sender reputation builds." });
    } catch (err) {
      toast({ title: "Could not start warmup", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setStartingWarmup(false);
    }
  }

  const verifiedCount = deliv ? [deliv.spfVerified, deliv.dkimVerified, deliv.dmarcVerified].filter(Boolean).length : 0;
  const verifiedPct = Math.round((verifiedCount / 3) * 100);
  const warmupDay = (() => {
    if (!deliv?.warmupStartedAt) return null;
    const start = new Date(deliv.warmupStartedAt).getTime();
    if (Number.isNaN(start)) return null;
    const elapsed = Math.floor((Date.now() - start) / 86_400_000);
    return Math.min(Math.max(elapsed + 1, 1), WARMUP_DAYS);
  })();

  if (providersOnly) return <div className="py-4"><h2 className="text-lg font-semibold">Data providers</h2>
      <h2 className="mono-label mt-8">DATA PROVIDERS</h2>
      <p className="mt-1.5 text-sm text-inkmuted">
        Bring your existing subscriptions. Meridian never marks up your provider credits — your keys stay encrypted at rest and are only
        used to fetch leads you request.
      </p>

      {/* Provider cards */}
      <div className="desk-provider-grid mt-4">
        <ProviderCard
          name="Apollo.io"
          icon={<Database className="h-4 w-4" />}
          description="Search 270M+ contacts with Apollo credits from your own plan. Title and region filters follow your campaign ICP."
          docsUrl="https://docs.apollo.io/reference/introduction"
          connected={state?.apollo.connected || false}
          maskedKey={state?.apollo.keyMasked || null}
          keyValue={apolloKey}
          onKeyChange={(value) => {
            setApolloKey(value);
            setProviderErrors((previous) => ({ ...previous, apollo: undefined }));
          }}
          onSave={() => void save("apollo")}
          saving={savingApollo}
          saveError={providerErrors.apollo}
          keyLabel="Apollo API key"
          keyPlaceholder="Paste your Apollo API key"
        />
        <ProviderCard
          name="Lusha"
          icon={<KeyRound className="h-4 w-4" />}
          description="Pull verified direct dials and emails from your Lusha credits. Works with the ICP titles defined per campaign."
          docsUrl="https://www.lusha.com/developers/"
          connected={state?.lusha.connected || false}
          maskedKey={state?.lusha.keyMasked || null}
          keyValue={lushaKey}
          onKeyChange={(value) => {
            setLushaKey(value);
            setProviderErrors((previous) => ({ ...previous, lusha: undefined }));
          }}
          onSave={() => void save("lusha")}
          saving={savingLusha}
          saveError={providerErrors.lusha}
          keyLabel="Lusha API key"
          keyPlaceholder="Paste your Lusha API key"
        />
      </div>

</div>;

  return (
    <div className="desk-page">
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Integrations</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-inkmuted">Connect your own Apollo or Lusha API key below. Then open a campaign → Add leads → Apollo / Lusha to import. Provider permissions and credits still apply. Importing adds people to your list; run research separately to create their briefs.</p>
      <div className="mt-6"><ChatGptMcpCard /></div>

      <h2 className="mono-label mt-8">DATA PROVIDERS</h2>
      <p className="mt-1.5 text-sm text-inkmuted">
        Bring your existing subscriptions. Meridian never marks up your provider credits — your keys stay encrypted at rest and are only
        used to fetch leads you request.
      </p>

      {/* Provider cards */}
      <div className="desk-provider-grid mt-4">
        <ProviderCard
          name="Apollo.io"
          icon={<Database className="h-4 w-4" />}
          description="Search 270M+ contacts with Apollo credits from your own plan. Title and region filters follow your campaign ICP."
          docsUrl="https://docs.apollo.io/reference/introduction"
          connected={state?.apollo.connected || false}
          maskedKey={state?.apollo.keyMasked || null}
          keyValue={apolloKey}
          onKeyChange={(value) => {
            setApolloKey(value);
            setProviderErrors((previous) => ({ ...previous, apollo: undefined }));
          }}
          onSave={() => void save("apollo")}
          saving={savingApollo}
          saveError={providerErrors.apollo}
          keyLabel="Apollo API key"
          keyPlaceholder="Paste your Apollo API key"
        />
        <ProviderCard
          name="Lusha"
          icon={<KeyRound className="h-4 w-4" />}
          description="Pull verified direct dials and emails from your Lusha credits. Works with the ICP titles defined per campaign."
          docsUrl="https://www.lusha.com/developers/"
          connected={state?.lusha.connected || false}
          maskedKey={state?.lusha.keyMasked || null}
          keyValue={lushaKey}
          onKeyChange={(value) => {
            setLushaKey(value);
            setProviderErrors((previous) => ({ ...previous, lusha: undefined }));
          }}
          onSave={() => void save("lusha")}
          saving={savingLusha}
          saveError={providerErrors.lusha}
          keyLabel="Lusha API key"
          keyPlaceholder="Paste your Lusha API key"
        />
      </div>

      {/* Other sources */}
      <div className="glass mt-6 rounded-xl p-5 sm:p-6">
        <h2 className="font-semibold tracking-tight">Always included — no key required</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-line p-4">
            <Globe className="h-4 w-4 text-gold" />
            <p className="mt-2 font-medium tracking-tight">AI web sourcing</p>
            <p className="mt-1 text-xs leading-relaxed text-inkmuted">
              Meridian searches the live web for companies and decision-makers matching your ICP, scaled to your plan limits.
            </p>
          </div>
          <div className="rounded-lg border border-line p-4">
            <Upload className="h-4 w-4 text-gold" />
            <p className="mt-2 font-medium tracking-tight">CSV / Excel import</p>
            <p className="mt-1 text-xs leading-relaxed text-inkmuted">
              Drop in any list you already own. Columns are auto-mapped and deduped — Prospect Name and Company Name are the only must-haves.
            </p>
          </div>
        </div>
      </div>

      {!syncLoaded ? (
        <div className="flex items-center justify-center py-20">
          <Spinner className="h-5 w-5 text-gold" />
        </div>
      ) : (
        <>
          <section className="mt-12 rounded-xl border border-line p-6" aria-label="CRM export">
            <h2 className="text-xl font-semibold">Take your research into your CRM</h2>
            <p className="mt-2 text-sm text-inkmuted">Open a campaign and select Export CSV. The file includes contact details, source links, research, and available email drafts for manual import into your CRM or sequencer.</p>
            <p className="mt-3 text-sm text-inkmuted">Direct CRM sync and Outlook sending are not available in this release. Exporting or drafting does not send an email.</p>
          </section>

          {/* Email deliverability */}
          <section className="mt-12" aria-label="Email deliverability">
            <p className="mono-label">EMAIL DELIVERABILITY</p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight">Send from a domain that lands in the inbox</h2>
            <p className="mt-1.5 text-sm text-inkmuted">
              Add your sending domain, publish the generated DNS records at your provider, then run each authentication check before
              sequences go out.
            </p>

            {/* Domain + DNS records */}
            <div className="glass mt-5 rounded-xl p-5 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="sending-domain">Sending domain</Label>
                  <Input
                    id="sending-domain"
                    className="border-line2 bg-ink/5 font-mono text-xs"
                    placeholder="mail.yourcompany.com"
                    value={domainInput}
                    onChange={(e) => setDomainInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && domainInput.trim()) void saveDomain();
                    }}
                  />
                </div>
                <Button onClick={() => void saveDomain()} disabled={savingDomain || domainInput.trim().length === 0} className="sm:w-auto">
                  {savingDomain ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
                  Save domain
                </Button>
              </div>

              {deliv?.domain && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="gap-1.5 border-goldline bg-goldsoft font-mono text-[11px] text-gold">
                    <Globe className="h-3 w-3" /> {deliv.domain}
                  </Badge>
                  <span className="text-xs text-inkfaint">Last DNS check {relativeTime(deliv.lastCheck)}</span>
                </div>
              )}

              {deliv && deliv.records.length > 0 && (
                <div className="mt-4 space-y-2">
                  <p className="mono-label text-[9px]">DNS RECORDS TO PUBLISH</p>
                  {deliv.records.map((record) => (
                    <div
                      key={`${record.type}-${record.host}-${record.value}`}
                      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-line bg-ink/[0.03] px-3 py-2.5"
                    >
                      <Badge variant="outline" className="flex-none border-line2 font-mono text-[10px] uppercase tracking-wider text-inkmuted">
                        {record.type}
                      </Badge>
                      <span className="min-w-0 max-w-[200px] flex-none truncate font-mono text-xs text-ink" title={record.host}>
                        {record.host}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-mono text-xs text-inkfaint" title={record.value}>
                        {record.value}
                      </span>
                      <button
                        type="button"
                        aria-label={`Copy ${record.host} record value`}
                        onClick={() => void copyRecordValue(record)}
                        className="inline-flex h-7 flex-none items-center gap-1.5 rounded-md border border-line px-2 text-[11px] text-inkmuted transition-colors hover:border-line2 hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <Copy className="h-3 w-3" /> Copy
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Authentication checks */}
              <div className="mt-6 space-y-2">
                <div className="flex items-center gap-3">
                  <p className="mono-label text-[9px]">AUTHENTICATION</p>
                  <span className="font-mono text-[11px] text-inkfaint">{verifiedCount}/3 verified</span>
                  <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={verifiedCount} aria-valuemin={0} aria-valuemax={3} aria-label="DNS verification progress">
                    <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${verifiedPct}%` }} />
                  </div>
                </div>
                {DELIVERABILITY_CHECKS.map((check) => {
                  const verified = deliv ? (check.key === "spf" ? deliv.spfVerified : check.key === "dkim" ? deliv.dkimVerified : deliv.dmarcVerified) : false;
                  const busy = verifying === check.key;
                  return (
                    <div key={check.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-line px-3 py-2.5">
                      {verified ? (
                        <CheckCircle2 className="h-4 w-4 flex-none text-gold" aria-hidden="true" />
                      ) : busy ? (
                        <Loader2 className="h-4 w-4 flex-none animate-spin text-inkfaint" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="h-4 w-4 flex-none text-inkfaint" aria-hidden="true" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-xs font-medium tracking-wider text-ink">{check.label}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-inkfaint">{check.description}</p>
                      </div>
                      <Badge variant="outline" className={cn("flex-none font-mono text-[10px] uppercase tracking-wider", verified ? "border-goldline bg-goldsoft text-gold" : "border-line text-inkfaint")}>
                        {verified ? "Verified" : "Pending"}
                      </Badge>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 flex-none border-line2 bg-transparent text-xs hover:border-goldline hover:text-gold"
                        onClick={() => void verifyCheck(check.key)}
                        disabled={busy || Boolean(deliv && deliv.domain === null)}
                      >
                        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                        Verify
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Warmup */}
            <div className="glass mt-4 rounded-xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-line2 bg-ink/5 text-[color:var(--amber)]">
                    <Flame className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-semibold tracking-tight">IP warmup</h3>
                    <p className="text-xs text-inkfaint">Ramp sending volume gradually so inbox providers trust your domain.</p>
                  </div>
                </div>
                {warmupDay === null ? (
                  <Button size="sm" onClick={() => void startWarmup()} disabled={startingWarmup}>
                    {startingWarmup ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flame className="h-4 w-4" />}
                    Start IP warmup
                  </Button>
                ) : (
                  <Badge variant="outline" className="gap-1.5 border-goldline bg-goldsoft font-mono text-[10px] uppercase tracking-wider text-gold">
                    <CheckCircle2 className="h-3 w-3" /> Day {warmupDay} of {WARMUP_DAYS}
                  </Badge>
                )}
              </div>
              <p className="mt-3.5 text-xs leading-relaxed text-inkmuted">
                {warmupDay === null
                  ? "New sending domains start cold. Warmup schedules a gradual ramp so mailbox providers learn your volume patterns safely."
                  : `Warmup in progress — day ${warmupDay} of ${WARMUP_DAYS}. Schedule: ${WARMUP_SCHEDULE}.`}
              </p>
            </div>
          </section>
        </>
      )}

      <div className="mt-6 flex items-center gap-2.5 rounded-xl border border-line bg-ink/[0.03] p-4 text-xs text-inkfaint">
        <ShieldCheck className="h-4 w-4 flex-none text-gold" />
        Keys are stored server-side and never exposed to the browser. Disconnecting deletes them immediately.
      </div>
    </div>
  );
}

/* ---------------- CRM provider card ---------------- */

function CrmProviderCard({
  meta,
  sync,
  busyAction,
  onConnect,
  onDisconnect,
  onPush,
  onAutoSync,
}: {
  meta: CrmProviderMeta;
  sync: CrmSyncDto | undefined;
  busyAction: string | null;
  onConnect: () => void;
  onDisconnect: () => void;
  onPush: () => void;
  onAutoSync: (on: boolean) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [showLog, setShowLog] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const timer = window.setTimeout(() => setConfirming(false), 3200);
    return () => window.clearTimeout(timer);
  }, [confirming]);

  const connected = Boolean(sync?.connected);
  const busy = Boolean(busyAction);
  const logEntries = (sync?.log || []).slice(0, 5);

  return (
    <div className="glass rounded-xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={cn("flex h-9 w-9 items-center justify-center rounded-lg border bg-ink/5", meta.iconCls)}>{meta.icon}</div>
          <div>
            <h3 className="font-semibold tracking-tight">{meta.name}</h3>
            <p className="text-xs text-inkfaint">{connected ? `Last sync ${relativeTime(sync?.lastSyncAt || null)}` : "Not connected"}</p>
          </div>
        </div>
        {connected ? (
          <Badge variant="outline" className="gap-1.5 border-goldline bg-goldsoft font-mono text-[10px] uppercase tracking-wider text-gold">
            <Check className="h-3 w-3" /> Connected
          </Badge>
        ) : (
          <Badge variant="outline" className="border-line font-mono text-[10px] uppercase tracking-wider text-inkfaint">
            Not connected
          </Badge>
        )}
      </div>

      <p className="mt-3.5 text-sm leading-relaxed text-inkmuted">{meta.blurb}</p>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs">
        <span className="inline-flex items-center gap-1.5 text-inkmuted">
          <Database className="h-3.5 w-3.5 text-gold" />
          <span className="font-mono tabular-nums">{sync?.syncedCount || 0}</span> contacts synced
        </span>
        <span className="inline-flex items-center gap-1.5 text-inkfaint">
          <Clock3 className="h-3.5 w-3.5" /> {connected ? relativeTime(sync?.lastSyncAt || null) : "no sync yet"}
        </span>
        <span className="ml-auto inline-flex items-center gap-2">
          <Switch
            id={`autosync-${meta.key}`}
            checked={Boolean(sync?.autoSync)}
            disabled={!connected || busy}
            onCheckedChange={(v) => onAutoSync(v)}
            aria-label={`Auto-sync nightly for ${meta.name}`}
          />
          <Label htmlFor={`autosync-${meta.key}`} className="cursor-pointer text-xs text-inkmuted">
            Auto-sync nightly
          </Label>
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {connected ? (
          <>
            <Button size="sm" onClick={onPush} disabled={busy}>
              {busyAction === "push" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUpRight className="h-4 w-4" />}
              Push prospects now
            </Button>
            <Button
              size="sm"
              variant={confirming ? "destructive" : "ghost"}
              className={confirming ? undefined : "text-inkfaint hover:text-ink"}
              onClick={() => {
                if (confirming) {
                  setConfirming(false);
                  onDisconnect();
                } else {
                  setConfirming(true);
                }
              }}
              disabled={busy}
            >
              {busyAction === "disconnect" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {confirming ? "Confirm disconnect" : "Disconnect"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-inkfaint hover:text-ink"
              onClick={() => setShowLog((v) => !v)}
              aria-expanded={showLog}
              disabled={busy}
            >
              <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showLog && "rotate-180")} />
              Sync log
            </Button>
          </>
        ) : (
          <Button size="sm" onClick={onConnect} disabled={busy}>
            {busyAction === "connect" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plug className="h-4 w-4" />}
            Connect
          </Button>
        )}
      </div>

      {showLog && connected && (
        <div className="mt-3 rounded-lg border border-line bg-ink/[0.03] p-3">
          {logEntries.length === 0 ? (
            <p className="text-xs text-inkfaint">No sync activity yet — push prospects or enable auto-sync to see entries here.</p>
          ) : (
            <ul className="max-h-40 space-y-2 overflow-y-auto pr-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-ink/15 [&::-webkit-scrollbar]:w-1.5">
              {logEntries.map((entry, idx) => (
                <li key={`${entry.at}-${idx}`} className="flex items-start gap-2 text-xs">
                  <span className={cn("mt-1.5 h-1.5 w-1.5 flex-none rounded-full", entry.ok ? "bg-gold" : "bg-destructive")} aria-hidden="true" />
                  <span className="min-w-0 flex-1 leading-relaxed text-inkmuted">{entry.message}</span>
                  <span className="flex-none font-mono text-[10px] text-inkfaint">{relativeTime(entry.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- API-key provider card (Apollo / Lusha) ---------------- */

function ProviderCard({
  name,
  icon,
  description,
  docsUrl,
  connected,
  maskedKey,
  keyValue,
  onKeyChange,
  onSave,
  saving,
  saveError,
  keyLabel,
  keyPlaceholder,
}: {
  name: string;
  icon: React.ReactNode;
  description: string;
  docsUrl: string;
  connected: boolean;
  maskedKey: string | null;
  keyValue: string;
  onKeyChange: (v: string) => void;
  onSave: () => void;
  saving: boolean;
  saveError?: string;
  keyLabel: string;
  keyPlaceholder: string;
}) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [pasteError, setPasteError] = useState("");
  const error = pasteError || saveError;

  function applyPaste(text: string) {
    const key = text.trim();
    if (!key || key.length > 200 || /\s/.test(key)) {
      setPasteError("Copy the API key by itself, then paste it again.");
      return;
    }
    setPasteError("");
    onKeyChange(key);
  }

  async function pasteFromClipboard() {
    try {
      applyPaste(await navigator.clipboard.readText());
    } catch {
      setPasteError("Clipboard access is unavailable. Paste directly into the API key field.");
      input.current?.focus();
    }
  }

  return (
    <div className="glass rounded-xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-line2 bg-ink/5 text-gold">{icon}</div>
          <div>
            <h2 className="font-semibold tracking-tight">{name}</h2>
            <p className="text-xs text-inkfaint">Bring your own key</p>
          </div>
        </div>
        {connected ? (
          <Badge variant="outline" className="gap-1.5 border-goldline bg-goldsoft font-mono text-[10px] uppercase tracking-wider text-gold">
            <Check className="h-3 w-3" /> Connected · {maskedKey}
          </Badge>
        ) : (
          <Badge variant="outline" className="border-line font-mono text-[10px] uppercase tracking-wider text-inkfaint">
            Not connected
          </Badge>
        )}
      </div>
      <p className="mt-3.5 text-sm leading-relaxed text-inkmuted">{description}</p>
      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor={inputId}>{keyLabel}</Label>
          <Input
            ref={input}
            id={inputId}
            type="password"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            disabled={saving}
            aria-describedby={error ? `${inputId}-error` : undefined}
            className="border-line2 bg-ink/5 font-mono text-xs"
            placeholder={keyPlaceholder}
            value={keyValue}
            onChange={(e) => {
              setPasteError("");
              onKeyChange(e.target.value);
            }}
            onPaste={(event) => {
              event.preventDefault();
              applyPaste(event.clipboardData.getData("text"));
            }}
          />
        </div>
        <Button type="button" variant="outline" onClick={() => void pasteFromClipboard()} disabled={saving} aria-label={`Paste ${keyLabel}`}>
          <ClipboardPaste className="h-4 w-4" /> Paste key
        </Button>
        <Button type="button" onClick={() => { setPasteError(""); onSave(); }} disabled={saving || keyValue.trim().length === 0} className="sm:w-auto">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plug className="h-4 w-4" />}
          {connected ? "Replace key" : "Connect"}
        </Button>
      </div>
      {error && <p id={`${inputId}-error`} className="mt-2 text-sm text-destructive" role="alert">{error}</p>}
      <a
        href={docsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-flex items-center gap-1.5 text-xs text-inkfaint transition-colors hover:text-gold focus-visible:outline-2 focus-visible:outline-ring"
      >
        Where to find this key <ExternalLink className="h-3 w-3" />
      </a>
    </div>
  );
}
