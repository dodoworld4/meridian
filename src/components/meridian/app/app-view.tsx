"use client";

import dynamicImport from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import {
  Target,
  Plug,
  Settings,
  LogOut,
  Plus,
  ChevronRight,
  ChevronDown,
  Loader2,
  CheckCircle2,
  ArrowUpRight,
  Ellipsis,
  Pencil,
  X,
  Search,
  ShieldCheck,
  KeyRound,
  MonitorSmartphone,
  History,
  Users,
  Brain,
  BrainCircuit,
  BarChart3,
  Home,
  NotebookPen,
  TrendingUp,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { MeridianLogo, MeridianMark } from "@/components/meridian/landing/logo";
import { TierBadge, UsageBar, EmptyState, SourceChip, Spinner, initialsOf } from "@/components/meridian/app/ui-bits";
import { TodayView, InsightsView } from "@/components/meridian/app/today-view";
import CampaignEditDialog from "@/components/meridian/app/campaign-edit-dialog";
import { api, type UserDto, type CampaignSummaryDto, type StatsDto, type PlanDto, type AuditLogDto } from "@/lib/client-api";
import TeamTab from "@/components/meridian/app/account-team-tab";
import AccountPlanTab from "@/components/meridian/app/account-plan-tab";
import DeveloperTab from "@/components/meridian/app/developer-tab";
import { cn } from "@/lib/utils";
import { navigateHash } from "@/lib/hash-nav";
import { hasSpecialPasswordCharacter } from "@/lib/password-policy";

export type AppRoute = "today" | "insights" | "campaigns" | "new" | "campaign" | "integrations" | "settings" | "command" | "waitlist" | "memory" | "crm" | "meeting" | "playbooks" | "prospects" | "accounts" | "pilot";

const ROUTE_TITLES: Partial<Record<AppRoute, string>> = {
  pilot: "Pilot results",
  today: "Today",
  insights: "Insights",
  campaigns: "Campaigns",
  new: "New campaign",
  campaign: "Campaign",
  integrations: "Integrations",
  settings: "Settings",
  command: "Command Center",
  waitlist: "Waitlist",
  memory: "Sales Memory",
  crm: "CRM & Analytics",
  meeting: "Meeting",
  playbooks: "Playbooks",
  prospects: "Prospects",
  accounts: "Accounts",
};

interface AppViewProps {
  user: UserDto;
  onUserUpdated: (user: UserDto) => void;
  onLogout: () => void;
  route: AppRoute;
  campaignId: string | null;
  prospectId?: string | null;
  prospectFromToday?: boolean;
  accountSite?: string | null;
  navigate: (hash: string) => void;
}

export default function AppView({ user, onUserUpdated, onLogout, route, campaignId, prospectId, prospectFromToday, accountSite, navigate }: AppViewProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [accountUsage, setAccountUsage] = useState<{ activeCampaigns: number; campaignLimit: number; briefsUsed: number; briefLimit: number; plan: string; active: boolean } | null>(null);
  const refreshUsage = useCallback(() => {
    void fetch("/api/campaigns", { cache: "no-store" })
      .then(async (response) => { if (response.ok) setAccountUsage((await response.json()).usage); })
      .catch(() => undefined);
  }, []);
  useEffect(() => { refreshUsage(); }, [route, refreshUsage]);

  // Discard the retired workspace preference on browsers that previously saved it.
  useEffect(() => {
    try {
      window.localStorage.removeItem("hx-ambience");
    } catch {
      // Browser storage may be disabled.
    }
  }, []);

  // Cmd+K / Ctrl+K opens the command palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* Workspace IA per spec: the six primary destinations in one group, and the
     additional working features tucked under "More" — nothing hidden that is
     real, nothing fake that is missing. */
  const navItems: { key: AppRoute; label: string; icon: React.ReactNode; target: string; group: "Work" | "More" }[] = [
    { key: "today", label: "Today", icon: <Home className="h-4 w-4" />, target: "#/app", group: "Work" },
    { key: "campaigns", label: "Campaigns", icon: <Target className="h-4 w-4" />, target: "#/app/campaigns", group: "Work" },
    { key: "prospects", label: "Prospects", icon: <Users className="h-4 w-4" />, target: "#/app/prospects", group: "Work" },
    { key: "accounts", label: "Accounts", icon: <Building2 className="h-4 w-4" />, target: "#/app/accounts", group: "Work" },
    { key: "insights", label: "Insights", icon: <TrendingUp className="h-4 w-4" />, target: "#/app/insights", group: "Work" },
    { key: "settings", label: "Settings", icon: <Settings className="h-4 w-4" />, target: "#/app/settings", group: "Work" },
    { key: "command", label: "Command Center", icon: <BrainCircuit className="h-4 w-4" />, target: "#/app/command", group: "More" },
    { key: "playbooks", label: "Playbooks", icon: <NotebookPen className="h-4 w-4" />, target: "#/app/playbooks", group: "More" },
    { key: "crm", label: "CRM & Analytics", icon: <BarChart3 className="h-4 w-4" />, target: "#/app/crm", group: "More" },
    { key: "memory", label: "Sales Memory", icon: <Brain className="h-4 w-4" />, target: "#/app/memory", group: "More" },
    { key: "integrations", label: "Integrations", icon: <Plug className="h-4 w-4" />, target: "#/app/integrations", group: "More" },
    ...(user.pilot
      ? [{ key: "pilot" as const, label: "Pilot results", icon: <BarChart3 className="h-4 w-4" />, target: "#/app/pilot", group: "More" as const }]
      : []),
  ];
  const NAV_GROUPS = ["Work", "More"] as const;
  const memberAllowedKeys = ["campaigns", "prospects", "accounts", "settings", "pilot"];

  const isMember = user.accountRole === "MEMBER";
  const mobileProspect = route === "prospects" && Boolean(prospectId);
  const mobileItems = navItems.filter(({ key }) => key === "prospects" || key === "campaigns" || (!isMember && key === "today"));
  useEffect(() => {
    if (isMember && !["campaigns", "campaign", "prospects", "accounts", "settings", "pilot"].includes(route)) navigate("#/app/campaigns");
  }, [isMember, route, navigate]);

  const sidebar = (
    <div className="ws-rail">
      {/* workspace switcher */}
      <div className="flex-none px-2.5 pt-2.5 pb-1.5">
        <button
          type="button"
          onClick={() => {
            navigate("#/app");
            setMobileNavOpen(false);
          }}
          className="ws-switch focus-visible:outline-2 focus-visible:outline-ring"
          aria-label="Go to Today"
        >
          <MeridianMark size={18} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold leading-tight text-ink">Meridian</span>
            <span className="block truncate text-[10.5px] leading-tight text-inkfaint">{user.company || "Workspace"}</span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 flex-none text-inkghost" />
        </button>
      </div>

      <nav className="ws-side-scroll px-2.5 pb-3" aria-label="Application navigation">
        {NAV_GROUPS.map((group) => {
          const items = navItems.filter(
            (item) => item.group === group && (!isMember || memberAllowedKeys.includes(item.key)),
          );
          if (items.length === 0) return null;
          return (
            <div key={group}>
              <p className="ws-nav-group">{group === "Work" ? "Workspace" : "More"}</p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const active =
                    route === item.key ||
                    ((route === "campaigns" || route === "campaign" || route === "new" || route === "meeting") && item.key === "campaigns");
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        navigate(item.target);
                        setMobileNavOpen(false);
                      }}
                      className="ws-nav-item focus-visible:outline-2 focus-visible:outline-ring"
                      data-active={active ? "true" : "false"}
                      aria-current={active ? "page" : undefined}
                    >
                      <span className="ws-nav-icon">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        {canSeeOwnerDashboard(user) && (
          <a href="/owner" className="ws-nav-item mt-0.5 focus-visible:outline-2 focus-visible:outline-ring">
            <span className="ws-nav-icon"><ShieldCheck className="h-4 w-4" aria-hidden /></span>
            <span className="truncate">Owner Dashboard</span>
          </a>
        )}
      </nav>

      {/* quiet plan usage meter */}
      <div className="ws-plan flex-none">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-inkmuted">Capacity</span>
          <span className="ws-plan-chip">{accountUsage?.plan || "Trial"}</span>
        </div>
        <div className="mt-2 space-y-2">
          <UsageBar
            label="Briefs"
            used={accountUsage?.briefsUsed ?? 0}
            limit={accountUsage?.plan === "unlimited" ? 999 : accountUsage?.briefLimit ?? 20}
          />
          <UsageBar
            label="Campaigns"
            used={accountUsage?.activeCampaigns ?? 0}
            limit={accountUsage?.plan === "unlimited" ? 999 : accountUsage?.campaignLimit ?? 1}
          />
        </div>
        {accountUsage && !accountUsage.active && (
          <p className="mt-1.5 text-[10.5px] text-warning">Plan expired — existing data is still available.</p>
        )}
        {!isMember && (
          <button
            type="button"
            onClick={() => navigate("#/pricing")}
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-inkfaint transition-colors hover:text-ink"
          >
            Manage plan <ArrowUpRight className="h-3 w-3" />
          </button>
        )}
      </div>

    </div>
  );

  return (
    <div className="meridian-app meridian-workspace flex min-h-dvh">
      {/* Quiet sticky left rail (220px per layout spec) */}
      <aside className="hidden w-[220px] flex-none lg:sticky lg:top-0 lg:block lg:h-dvh">
        {sidebar}
      </aside>

      {/* Main */}
      <main className={cn("min-w-0 flex-1", mobileProspect ? "pb-[env(safe-area-inset-bottom)]" : "pb-[calc(4rem+env(safe-area-inset-bottom))]", "lg:pb-0")}>
        {!mobileProspect && (
          <header className="flex min-h-12 items-center justify-between gap-3 border-b border-line bg-white px-4 pt-[env(safe-area-inset-top)] lg:hidden">
            <div className="flex min-w-0 items-center gap-2">
              <MeridianLogo markOnly size={20} />
              <span className="truncate text-sm font-semibold text-ink">{ROUTE_TITLES[route] ?? "Workspace"}</span>
            </div>
            <Button variant="ghost" size="icon" className="size-9" onClick={() => setPaletteOpen(true)} aria-label="Search workspace">
              <Search className="size-4" />
            </Button>
          </header>
        )}

        {/* Slim 44px sticky topbar: breadcrumb, search, briefs remaining, account menu */}
        <header className="ws-topbar max-lg:hidden">
          <div className="flex min-w-0 flex-1 items-center gap-2 text-[12.5px]">
            <button
              type="button"
              onClick={() => navigate("#/app")}
              className="flex-none text-inkfaint transition-colors hover:text-ink"
            >
              {user.company || "Meridian"}
            </button>
            <span aria-hidden className="flex-none text-inkghost">/</span>
            <span className="flex-none truncate font-medium text-ink">
              {ROUTE_TITLES[route] ?? "Workspace"}
            </span>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="ml-1 flex h-7 min-w-0 max-w-[340px] flex-1 items-center gap-2 rounded-md border border-line bg-white px-2.5 text-[12px] text-inkghost transition-colors hover:border-line2 hover:text-inkmuted focus-visible:outline-2 focus-visible:outline-ring"
              aria-label="Search workspace"
            >
              <Search className="h-3.5 w-3.5 flex-none" />
              <span className="min-w-0 flex-1 truncate text-left">Search leads, campaigns…</span>
              <kbd className="hidden flex-none rounded border border-line bg-bgbg px-1 font-mono text-[9.5px] text-inkfaint lg:inline">⌘K</kbd>
            </button>
          </div>

          <div className="flex flex-none items-center gap-2">
            {accountUsage && (
              <span className="ws-status-pill" title="Research briefs remaining this month">
                <span className="md-dot" data-tone="pos" aria-hidden="true" />
                {accountUsage.plan === "unlimited"
                  ? `${accountUsage.briefsUsed} briefs · Unlimited`
                  : `${accountUsage.briefsUsed} / ${accountUsage.briefLimit} briefs`}
              </span>
            )}
            {!isMember && route !== "new" && (
              <Button size="sm" className="h-7 px-2.5 text-xs font-medium" onClick={() => navigate("#/app/new")}>
                <Plus className="h-3.5 w-3.5" /> New campaign
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account menu"
                  title={user.name || user.email}
                  className="flex items-center gap-1 rounded-full border border-line bg-white p-0.5 pr-1.5 transition-colors hover:border-line2 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-ink text-[10px] font-semibold text-white">
                    {initialsOf(user.name || user.email)}
                  </span>
                  <ChevronDown className="h-3 w-3 flex-none text-inkfaint" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 border-line">
                <DropdownMenuLabel className="px-2.5 py-2">
                  <span className="block truncate text-[13px] font-semibold text-ink">{user.name || "Your account"}</span>
                  <span className="block truncate text-[11px] font-normal text-inkfaint">{user.email}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="gap-2 text-[13px]" onClick={() => navigate("#/app/settings")}>
                  <Settings className="h-3.5 w-3.5" /> Settings
                </DropdownMenuItem>
                {!isMember && (
                  <DropdownMenuItem className="gap-2 text-[13px]" onClick={() => navigate("#/pricing")}>
                    <ArrowUpRight className="h-3.5 w-3.5" /> Manage plan
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem className="gap-2 text-[13px]" onClick={onLogout}>
                  <LogOut className="h-3.5 w-3.5" /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <div className="relative">
          <div key={`${route}-${campaignId ?? ""}`} className="view-enter relative">
            {route === "today" && <TodayView user={user} navigate={navigate} accountUsage={accountUsage} onUsageChanged={refreshUsage} />}
            {route === "prospects" && <ProspectsWorkspace navigate={navigate} prospectId={prospectId ?? null} fromToday={Boolean(prospectFromToday)} />}
            {route === "insights" && <InsightsView navigate={navigate} />}
            {route === "pilot" && (user.pilot ? <PilotView /> : <TodayView user={user} navigate={navigate} accountUsage={accountUsage} onUsageChanged={refreshUsage} />)}
            {route === "command" && <CommandCenterView navigate={navigate} />}
            {route === "playbooks" && <PlaybooksView />}
            {route === "crm" && <CrmLazy navigate={navigate} />}
            {route === "meeting" && campaignId && <MeetingRoomLazy bookingId={campaignId} navigate={navigate} />}
            {route === "campaigns" && <CampaignsList navigate={navigate} />}
            {route === "accounts" && <AccountsViewLazy navigate={navigate} site={accountSite ?? null} />}
            {route === "waitlist" && user.isOwner === true && <WaitlistView />}
            {route === "waitlist" && user.isOwner !== true && <TodayView user={user} navigate={navigate} accountUsage={accountUsage} onUsageChanged={refreshUsage} />}
            {route === "memory" && <MemoryLazy />}
            {route === "integrations" && <IntegrationsView user={user} onUserUpdated={onUserUpdated} />}
            {route === "settings" && (isMember ? <div className="p-6"><TeamTab user={user} /></div> : <SettingsView user={user} onUserUpdated={onUserUpdated} navigate={navigate} onLogout={onLogout} />)}
            {route === "new" && (
              <WizardLazy navigate={navigate} user={user} />
            )}
            {/* key forces a remount when switching campaigns — without it the
                bulk-selection set, filters and research loop leak across
                campaigns (state is stored in plain useState, not a store). */}
            {route === "campaign" && campaignId && <CampaignLazy key={campaignId} campaignId={campaignId} user={user} navigate={navigate} />}
          </div>
        </div>
      </main>

      {!mobileProspect && (
        <nav aria-label="Mobile workspace navigation" className="ws-mobilebar">
          {mobileItems.map((item) => {
            const active = route === item.key || (item.key === "campaigns" && (route === "campaign" || route === "new"));
            return (
              <button key={item.key} type="button" onClick={() => navigate(item.target)} aria-current={active ? "page" : undefined}
                className="ws-mobile-tab focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring" data-active={active ? "true" : "false"}>
                <span>{item.icon}</span>
                {item.label}
              </button>
            );
          })}
          <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
            <SheetTrigger asChild>
              <button type="button" className="ws-mobile-tab focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                <span><Ellipsis className="size-5" aria-hidden="true" /></span> More
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[min(18rem,100vw)] overflow-y-auto border-line bg-white p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
              <SheetTitle className="sr-only">Workspace navigation</SheetTitle>
              {sidebar}
            </SheetContent>
          </Sheet>
        </nav>
      )}

      <CommandPaletteLazy
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        navigate={navigate}
        onLogout={onLogout}
      />
    </div>
  );
}

/* Lazy-load heavy views */
const IntegrationsView = dynamicImport(() => import("@/components/meridian/app/integrations-view"), { loading: () => <Spinner className="mx-auto mt-16" /> });
const CommandCenterView = dynamicImport(() => import("@/components/meridian/app/command-center-view"), { loading: () => <Spinner className="mx-auto mt-16" /> });
const PlaybooksView = dynamicImport(() => import("@/components/meridian/app/playbooks-view"), { loading: () => <Spinner className="mx-auto mt-16" /> });
const PilotView = dynamicImport(() => import("@/components/meridian/app/pilot-results-view").then((module) => module.PilotResultsView), { loading: () => <Spinner className="mx-auto mt-16" /> });
const WaitlistView = dynamicImport(() => import("@/components/meridian/app/waitlist-view"), { loading: () => <Spinner className="mx-auto mt-16" /> });

const ProspectsWorkspace = dynamicImport(() => import("@/components/meridian/app/prospects-workspace"), {
  loading: () => <ViewLoader />,
});
const AccountsViewLazy = dynamicImport(() => import("@/components/meridian/app/accounts-view"), {
  loading: () => <ViewLoader />,
});
const WizardLazy = dynamicImport(() => import("@/components/meridian/app/campaign-wizard"), {
  loading: () => <ViewLoader />,
});
const CampaignLazy = dynamicImport(() => import("@/components/meridian/app/campaign-detail"), {
  loading: () => <ViewLoader />,
});
const CommandPaletteLazy = dynamicImport(() => import("@/components/meridian/app/command-palette"), {
  loading: () => null,
});
const MemoryLazy = dynamicImport(() => import("@/components/meridian/app/memory-view"), {
  loading: () => <ViewLoader />,
});
const CrmLazy = dynamicImport(() => import("@/components/meridian/app/crm-view"), {
  loading: () => <ViewLoader />,
});
const MeetingRoomLazy = dynamicImport(() => import("@/components/meridian/app/meeting-room"), {
  loading: () => <ViewLoader />,
});

function ViewLoader() {
  return (
    <div className="flex items-center justify-center py-32">
      <Spinner className="text-gold" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Campaigns list                                                      */
/* ------------------------------------------------------------------ */

function CampaignsList({ navigate }: { navigate: (hash: string) => void }) {
  const [campaigns, setCampaigns] = useState<CampaignSummaryDto[] | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<CampaignSummaryDto | null>(null);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("recent");
  const query = search.trim().toLowerCase();
  const matches = campaigns?.filter(c => `${c.name} ${c.brief}`.toLowerCase().includes(query)) ?? [];
  if (sort === "hot") matches.sort((a, b) => b.hot - a.hot);
  if (sort === "score") matches.sort((a, b) => (b.avgScore ?? 0) - (a.avgScore ?? 0));

  const [loadFailed, setLoadFailed] = useState(false);
  const load = useCallback((stillHere: () => boolean = () => true) => api.listCampaigns().then(({ campaigns }) => {
    if (!stillHere()) return;
    setCampaigns(campaigns);
    setLoadFailed(false);
  }, () => {
    if (stillHere()) setLoadFailed(true);
  }), []);
  useEffect(() => {
    let active = true;
    void load(() => active);
    return () => { active = false; };
  }, [load]);

  const confirmTarget = campaigns?.find((c) => c.id === confirmId) || null;
  const totalLeads = campaigns?.reduce((sum, c) => sum + c.prospectCount, 0) ?? 0;
  const totalHot = campaigns?.reduce((sum, c) => sum + c.hot, 0) ?? 0;
  const avgScoreAll = campaigns && campaigns.length
    ? Math.round(campaigns.reduce((sum, c) => sum + (c.avgScore || 0), 0) / campaigns.length)
    : 0;

  async function remove(id: string) {
    setDeleting(id);
    setConfirmId(null);
    try {
      await api.deleteCampaign(id);
      await load();
    } catch {
      /* toast handled globally */
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="desk-page">
      <div className="desk-page-header">
        <div>
          <p className="mono-label">Outbound workspace</p>
          <h1 className="mt-1 text-[24px] font-bold tracking-[-0.025em] text-ink">Campaigns</h1>
          <p className="mt-1 text-sm text-inkmuted">Organize target buyers, sourcing runs, AI briefs, and outreach sequences.</p>
        </div>
        <Button className="h-10 rounded-lg px-4 text-[13px] font-semibold shadow-sm" onClick={() => navigate("#/app/new")}>
          <Plus className="h-4 w-4" /> New campaign
        </Button>
      </div>

      {campaigns && campaigns.length > 0 && (
        <div className="ws-summary-strip">
          <div className="glass p-3.5">
            <p className="mono-label">Campaigns</p>
            <p className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-ink">{campaigns.length}</p>
          </div>
          <div className="glass p-3.5">
            <p className="mono-label">Total leads</p>
            <p className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-ink">{totalLeads.toLocaleString()}</p>
          </div>
          <div className="glass p-3.5">
            <p className="mono-label flex items-center gap-1.5"><span className="md-dot" data-tone="amber" aria-hidden="true" />Hot 85+</p>
            <p className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-[var(--heat)]">{totalHot.toLocaleString()}</p>
          </div>
          <div className="glass p-3.5">
            <p className="mono-label">Avg score</p>
            <p className="mt-1.5 text-xl font-semibold tracking-tight tabular-nums text-ink">{avgScoreAll || "—"}</p>
          </div>
        </div>
      )}

      {campaigns && campaigns.length > 0 && <div className="campaign-tools !mt-0 !mb-3">
        <label className="relative min-w-0 flex-1">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-inkghost" />
          <Input className="h-9 rounded-md border-line bg-white pl-9 text-[13px]" type="search" placeholder="Search by name or brief…" aria-label="Search campaigns"
            value={search} onChange={event => setSearch(event.target.value)} />
        </label>
        <select className="h-9 max-w-full rounded-md border border-line bg-white px-3 text-[12.5px] font-medium text-ink" aria-label="Sort campaigns"
          value={sort} onChange={event => setSort(event.target.value)}>
          <option value="recent">Most recent</option>
          <option value="hot">Most hot leads</option>
          <option value="score">Highest average score</option>
        </select>
        <span role="status" className="font-mono text-[11px] text-inkfaint">{matches.length} / {campaigns.length}</span>
      </div>}

      <div className="ws-card mt-3 divide-y divide-line">
        {loadFailed ? (
          <div role="alert" className="py-10 text-center">
            <p className="mb-3">Couldn’t load campaigns. Check your connection and try again.</p>
            <Button variant="outline" onClick={() => void load()}>Retry</Button>
          </div>
        ) : campaigns === null ? (
          <div className="flex justify-center py-16">
            <Spinner className="text-gold" />
          </div>
        ) : campaigns.length === 0 ? (
          <EmptyState
            icon={<Target className="h-5 w-5" />}
            title="No campaigns yet"
            description="A campaign keeps your target buyer, lead list, research and email drafts together. Create one, add leads, then run research when you are ready."
            action={
              <Button onClick={() => navigate("#/app/new")}>
                <Plus className="h-4 w-4" /> Create your first campaign
              </Button>
            }
          />
        ) : (
          matches.length === 0 ? <div className="py-12 text-center">
            <p className="mb-3">No campaigns match your search.</p>
            <Button variant="outline" onClick={() => setSearch("")}>Clear search</Button>
          </div> : matches.map((c) => {
            const researchPct = c.prospectCount > 0 ? Math.min(100, Math.round((100 * c.researched) / c.prospectCount)) : 0;
            return (
            <div key={c.id} className="desk-campaign-row transition-colors hover:bg-[#f9fafb]">
                <button
                  type="button"
                  onClick={() => navigate(`#/app/campaigns/${c.id}`)}
                  className="min-h-10 min-w-0 text-left focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="flex items-center gap-2">
                    <span className="ws-status-dot" data-status={c.status} aria-hidden="true" />
                    <h3 className="truncate text-[13.5px] font-semibold tracking-tight text-ink">{c.name}</h3>
                    <span className="text-[11px] capitalize text-inkfaint">{c.status}</span>
                  </span>
                  <span className="mt-0.5 block line-clamp-1 pl-3.5 text-[12px] text-inkmuted">{c.brief}</span>
                </button>
                <div className="desk-campaign-actions flex flex-wrap items-center gap-1">
                  {/* Edit name / brief / targeting without opening the campaign */}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-inkfaint hover:bg-bg2 hover:text-gold"
                    onClick={() => setEditTarget(c)}
                    aria-label={`Edit campaign ${c.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span className="sr-only">Edit campaign</span>
                  </Button>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-inkfaint hover:bg-[var(--neg-soft)] hover:text-destructive" onClick={() => setConfirmId(c.id)} disabled={deleting === c.id}>
                    {deleting === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                    <span className="sr-only">Delete campaign</span>
                  </Button>
                  <Button variant="outline" size="sm" className="h-8 rounded-lg border-line2 bg-panel px-2.5 text-xs font-semibold hover:bg-goldsoft hover:text-gold2" onClick={() => navigate(`#/app/campaigns/${c.id}`)}>
                    Open <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              <div className="desk-campaign-stats">
                <ListStat label="Leads" value={c.prospectCount} />
                <ListStat label="Hot" value={c.hot} accent />
                <ListStat label="Warm" value={c.warm} />
                <ListStat label="Researched" value={c.researched} />
                <ListStat label="Contacted" value={c.contacted} />
                <ListStat label="Avg score" value={c.avgScore || "—"} />
              </div>
              {c.prospectCount > 0 && (
                <div className="desk-campaign-progress flex items-center gap-2.5">
                  <div className="campaign-progress mt-0 flex-1" role="progressbar"
                    aria-label={`Leads researched in ${c.name}`} aria-valuemin={0} aria-valuemax={c.prospectCount} aria-valuenow={c.researched}>
                    <span style={{ width: `${researchPct}%` }} />
                  </div>
                  <span className="flex-none font-mono text-[10px] font-medium tabular-nums text-inkfaint">{researchPct}% researched</span>
                </div>
              )}
            </div>
            );
          })
        )}
      </div>

      {/* Edit campaign dialog (name / brief / targeting) */}
      <CampaignEditDialog
        open={Boolean(editTarget)}
        onOpenChange={(o) => !o && setEditTarget(null)}
        campaign={editTarget ? { id: editTarget.id, name: editTarget.name, brief: editTarget.brief, filters: editTarget.filters, hasIcp: editTarget.hasIcp } : null}
        onSaved={() => load()}
      />

      {/* Delete confirmation */}
      <AlertDialog open={Boolean(confirmId)} onOpenChange={(o) => !o && setConfirmId(null)}>
        <AlertDialogContent className="border-line bg-popover">
          <AlertDialogHeader>
            <AlertDialogTitle className="tracking-tight">Delete this campaign?</AlertDialogTitle>
            <AlertDialogDescription className="text-inkmuted">
              {confirmTarget ? `"${confirmTarget.name}" and its ${confirmTarget.prospectCount} leads, briefs and research will be permanently removed. This cannot be undone.` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-line2 bg-transparent text-inkmuted hover:bg-ink/5 hover:text-ink">
              Keep campaign
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                if (confirmId) void remove(confirmId);
              }}
            >
              Delete permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ListStat({ label, value, accent }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <div>
      <p className="mono-label">{label}</p>
      <p className={cn("mt-1 text-base font-semibold tabular-nums", accent && Number(value) > 0 && "text-[var(--heat)]")}>{value}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

const AUDIT_LABELS: Record<string, string> = {
  "auth.signup": "Account created",
  "auth.login.success": "Signed in",
  "auth.login.failed": "Failed sign-in attempt",
  "auth.login.rate_limited": "Sign-in temporarily locked",
  "auth.demo_login": "Demo session started",
  "auth.logout": "Signed out",
  "auth.logout_all": "Signed out of all devices",
  "auth.password_changed": "Password changed",
  "account.profile_updated": "Profile updated",
  "account.plan_changed": "Plan changed",
  "integrations.keys_saved": "Integration keys updated",
  "integrations.sync": "Data provider sync",
  "campaign.created": "Campaign created",
  "campaign.updated": "Campaign updated",
  "campaign.deleted": "Campaign deleted",
  "campaign.imported": "CSV/Excel leads imported",
  "campaign.ai_sourced": "AI-sourced leads added",
  "campaign.exported": "CSV export downloaded",
  "campaign.analyzed": "ICP analyzed",
  "campaign.bulk_action": "Bulk lead action",
  "research.batch": "AI research batch",
  "prospect.deleted": "Lead removed",
  "prospect.status_changed": "Lead status changed",
  "outreach.generated": "Outreach drafts generated",
  "outreach.updated": "Outreach updated",
  "outreach.sent": "Outreach sent (demo)",
  "outreach.deleted": "Outreach deleted",
  "reply.action": "Reply action taken",
  "reply.seeded": "Replies received (demo)",
  "meeting.logged": "Meeting logged + summarized",
  "waitlist.submitted": "Waitlist application received",
  "waitlist.status_changed": "Waitlist lead triaged",
  "security.rate_limited": "Rate limit hit",
};

function canSeeOwnerDashboard(user: UserDto) {
  return user.isOwner === true && user.email.trim().toLowerCase() === "sdgsyash007@gmail.com";
}

function SettingsView({
  user,
  onUserUpdated,
  navigate,
  onLogout,
}: {
  user: UserDto;
  onUserUpdated: (u: UserDto) => void;
  navigate: (hash: string) => void;
  onLogout: () => void;
}) {
  const initialTab = (() => {
    if (typeof window === "undefined") return "profile";
    const h = window.location.hash;
    if (h.includes("tab=security")) return "security";
    if (h.includes("tab=plan")) return "plan";
    return "profile";
  })();
  const [tab, setTab] = useState(initialTab);

  /* Deep links like #/app/settings?tab=plan can arrive while settings is already
     mounted ("Manage plan" button, command palette). The component isn't remounted
     because the route string is the same, so sync the tab from the hash here. */
  useEffect(() => {
    const sync = () => {
      const h = window.location.hash;
      if (h.includes("tab=security")) setTab("security");
      else if (h.includes("tab=plan")) setTab("plan");
      else setTab("profile");
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  return (
    <div className="desk-page">
      <div className="desk-page-header">
        <div>
          <p className="mono-label">Account &amp; preferences</p>
          <h1 className="mt-1 text-[24px] font-bold tracking-[-0.025em] text-ink">Settings</h1>
          <p className="mt-1 text-sm text-inkmuted">Manage your profile, billing plan, team members, developer keys, and security.</p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mt-5">
        <TabsList className="desk-tabs">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="plan">Plan &amp; billing</TabsTrigger>
          <TabsTrigger value="team" className="gap-1.5">
            <Users className="h-3.5 w-3.5" /> Team
          </TabsTrigger>
          <TabsTrigger value="developer" className="gap-1.5">
            <Brain className="h-3.5 w-3.5" /> Developer
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" /> Security
          </TabsTrigger>
          {canSeeOwnerDashboard(user) && (
            <TabsTrigger value="owner" className="gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Owner Dashboard
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="profile">
          <ProfileTab user={user} onUserUpdated={onUserUpdated} />
        </TabsContent>
        <TabsContent value="plan">
          <AccountPlanTab navigate={navigate} />
        </TabsContent>
        <TabsContent value="team">
          <TeamTab user={user} />
        </TabsContent>
        <TabsContent value="developer">
          <DeveloperTab />
        </TabsContent>
        <TabsContent value="security">
          <SecurityTab user={user} onLogout={onLogout} />
        </TabsContent>
        {canSeeOwnerDashboard(user) && (
          <TabsContent value="owner" className="mt-5 rounded-xl border border-line bg-panel p-5">
            <h2 className="text-lg font-semibold text-ink">Owner dashboard</h2>
            <p className="mt-1 text-sm text-inkmuted">Find registered users, review the waitlist, and manage account plans.</p>
            <Button asChild className="mt-4">
              <a href="/owner">Open Owner Dashboard <ArrowUpRight className="h-3.5 w-3.5" aria-hidden /></a>
            </Button>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function ProfileTab({ user, onUserUpdated }: { user: UserDto; onUserUpdated: (u: UserDto) => void }) {
  const [name, setName] = useState(user.name || "");
  const [company, setCompany] = useState(user.company || "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const { user: updated } = await api.updateProfile({ name, company });
      onUserUpdated(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="glass mt-4 rounded-2xl p-5 sm:p-6">
      <h2 className="font-semibold tracking-tight">Profile</h2>
      <p className="mt-1 text-xs text-inkfaint">{user.email}</p>
      <form onSubmit={saveProfile} className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="settings-name">Full name</Label>
          <Input id="settings-name" className="border-line2 bg-panel" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Cooper" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="settings-company">Company</Label>
          <Input id="settings-company" className="border-line2 bg-panel" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Acme Inc" />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saved ? "Saved" : "Save changes"}
          </Button>
        </div>
      </form>

      <button
        type="button"
        onClick={() => navigateHash("#/app/integrations")}
        className="mt-4 text-xs text-inkmuted underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      >
        Manage Apollo & Lusha integrations →
      </button>
    </div>
  );
}

/* ---------------- Security tab ---------------- */

const SECURITY_POSTURE: { label: string; detail: string }[] = [
  { label: "Password hashing (scrypt)", detail: "Random per-user salt, constant-time comparison — passwords are never stored or logged in plain text." },
  { label: "Signed HTTP-only sessions", detail: "HMAC-SHA256 signed session cookies; JavaScript can never read them." },
  { label: "Session revocation", detail: "Changing your password or signing out remotely invalidates every issued session instantly." },
  { label: "Brute-force & rate limiting", detail: "Sliding-window limits on sign-in, sign-up, AI sourcing, imports and exports; per-account lockout after repeated failures." },
  { label: "CSRF origin checks", detail: "Every state-changing request is verified against the request origin." },
  { label: "Security headers", detail: "Content-Security-Policy, frame-deny, nosniff and referrer hardening applied to every response." },
  { label: "Strict input validation", detail: "Every API payload is schema-validated; row counts, lengths and enum values are capped server-side." },
  { label: "Per-user data isolation", detail: "Campaigns, leads and briefs are scoped to your account on every query — cross-account access is impossible by construction." },
  { label: "Audit trail", detail: "Security-relevant events are recorded below so you always know what happened, when, and from where." },
];

function SecurityTab({ user, onLogout }: { user: UserDto; onLogout: () => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changing, setChanging] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaved, setPwSaved] = useState(false);
  const [logs, setLogs] = useState<AuditLogDto[] | null>(null);
  const [revoking, setRevoking] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .getAudit(50)
      .then((r) => alive && setLogs(r.logs))
      .catch(() => alive && setLogs([]));
    return () => {
      alive = false;
    };
  }, []);

  const pwChecks = {
    length: newPassword.length >= 8,
    letter: /[a-zA-Z]/.test(newPassword),
    number: /[0-9]/.test(newPassword),
    special: hasSpecialPasswordCharacter(newPassword),
    match: confirmPassword.length > 0 && newPassword === confirmPassword,
  };

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError(null);
    setPwSaved(false);
    if (newPassword !== confirmPassword) {
      setPwError("New passwords do not match.");
      return;
    }
    setChanging(true);
    try {
      await api.changePassword(currentPassword || undefined, newPassword);
      setPwSaved(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setPwSaved(false), 4000);
      api.getAudit(50).then((r) => setLogs(r.logs)).catch(() => undefined);
    } catch (err) {
      setPwError(err instanceof Error ? err.message : "Could not change password.");
    } finally {
      setChanging(false);
    }
  }

  async function revokeAll() {
    setRevoking(true);
    try {
      await api.logoutAll();
      onLogout();
    } finally {
      setRevoking(false);
    }
  }

  return (
    <div className="mt-4 space-y-6">
      {/* Password */}
      <div className="glass rounded-2xl p-5 sm:p-6">
        <h2 className="font-semibold tracking-tight">Password</h2>
        <p className="mt-1 text-xs text-inkfaint">
          Changing your password signs out every other device instantly. Use at least 8 characters with a letter, a number, and a special character.
        </p>
        <form onSubmit={changePassword} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="pw-current">Current password</Label>
            <Input
              id="pw-current"
              type="password"
              required
              autoComplete="current-password"
              className="border-line2 bg-panel"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pw-new">New password</Label>
            <Input
              id="pw-new"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className="border-line2 bg-panel"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            {newPassword.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                <PwCheck ok={pwChecks.length} label="8+ chars" />
                <PwCheck ok={pwChecks.letter} label="letter" />
                <PwCheck ok={pwChecks.number} label="number" />
                <PwCheck ok={pwChecks.special} label="special character" />
                <PwCheck ok={pwChecks.match} label="match" />
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pw-confirm">Confirm new password</Label>
            <Input
              id="pw-confirm"
              type="password"
              required
              autoComplete="new-password"
              className="border-line2 bg-panel"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-3 sm:col-span-2">
            <Button type="submit" disabled={changing || !pwChecks.length || !pwChecks.letter || !pwChecks.number || !pwChecks.special || !pwChecks.match}>
              {changing ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              Update password
            </Button>
            {pwSaved && <span className="text-xs text-gold">Password updated — other devices signed out.</span>}
          </div>
          {pwError && (
            <p role="alert" className="sm:col-span-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
              {pwError}
            </p>
          )}
        </form>
      </div>

      {/* Sessions */}
      <div className="glass rounded-2xl p-5 sm:p-6">
        <h2 className="font-semibold tracking-tight">Sessions</h2>
        <div className="mt-2 space-y-1.5 text-xs text-inkmuted">
          <p>
            Current session: {user.email} {user.lastLoginAt ? `· last sign-in ${new Date(user.lastLoginAt).toLocaleString()}` : ""}
          </p>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line p-4">
          <div>
            <p className="text-sm font-medium tracking-tight">Sign out of all devices</p>
            <p className="mt-1 text-xs text-inkmuted">Lost a laptop? Revokes every active session immediately — including this one.</p>
          </div>
          <Button variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/10" disabled={revoking} onClick={() => void revokeAll()}>
            {revoking ? <Loader2 className="h-4 w-4 animate-spin" /> : <MonitorSmartphone className="h-4 w-4" />}
            Sign out everywhere
          </Button>
        </div>
      </div>

      {/* Posture */}
      <div className="glass rounded-2xl p-5 sm:p-6">
        <h2 className="font-semibold tracking-tight">Your security posture</h2>
        <p className="mt-1 text-xs text-inkfaint">Active protections on this workspace.</p>
        <ul className="mt-4 space-y-2.5">
          {SECURITY_POSTURE.map((item) => (
            <li key={item.label} className="flex items-start gap-3 rounded-lg border border-line bg-ink/[0.03] px-3.5 py-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 flex-none text-gold" />
              <div>
                <p className="text-sm font-medium tracking-tight">{item.label}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-inkmuted">{item.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Audit log */}
      <div className="glass rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold tracking-tight">Audit log</h2>
          <Badge variant="outline" className="border-line font-mono text-[9px] uppercase tracking-widest text-inkfaint">
            last 50 events
          </Badge>
        </div>
        <p className="mt-1 text-xs text-inkfaint">Every security-relevant action on your account, newest first.</p>
        <div className="mt-4 max-h-96 overflow-y-auto rounded-2xl border border-line">
          {logs === null ? (
            <div className="flex justify-center py-10">
              <Spinner className="text-gold" />
            </div>
          ) : logs.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-inkfaint">No events recorded yet.</p>
          ) : (
            <ul className="divide-y divide-[color:var(--line)]">
              {logs.map((log) => (
                <li key={log.id} className="flex items-start gap-3 px-4 py-2.5 text-xs">
                  <History className="mt-0.5 h-3.5 w-3.5 flex-none text-inkfaint" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-ink">{AUDIT_LABELS[log.action] || log.action}</p>
                    {log.detail && <p className="mt-0.5 truncate text-inkfaint">{log.detail}</p>}
                  </div>
                  <div className="flex-none text-right">
                    <p className="text-inkfaint">{new Date(log.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
                    {log.ip && <p className="mt-0.5 font-mono text-[9px] text-inkfaint">{log.ip}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function PwCheck({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider", ok ? "border-goldline bg-goldsoft text-gold" : "border-line text-inkfaint")}>
      <CheckCircle2 className={cn("h-3 w-3", ok ? "text-gold" : "text-inkfaint")} />
      {label}
    </span>
  );
}
