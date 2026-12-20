"use client";

import dynamicImport from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  Target,
  Plug,
  Settings,
  LogOut,
  Plus,
  ChevronRight,
  ChevronDown,
  Loader2,
  Sparkles,
  CheckCircle2,
  ListChecks,
  ArrowUpRight,
  Menu,
  Pencil,
  X,
  Search,
  ShieldCheck,
  TrendingUp,
  BookOpen,
  KeyRound,
  MonitorSmartphone,
  History,
  Users,
  Brain,
  BarChart3,
  Command,
  NotebookPen,
  Flame,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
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
import { MeridianLogo } from "@/components/meridian/landing/logo";
import { TierBadge, UsageBar, EmptyState, SourceChip, Spinner, initialsOf } from "@/components/meridian/app/ui-bits";
import { WorkspaceMetrics } from "./workspace-metrics";
import { WeeklyActivity } from "./weekly-activity";
import ResearchHandoffCard from "./research-handoff-card";
import { WorkflowGuide } from "./workflow-guide";
import CampaignEditDialog from "@/components/meridian/app/campaign-edit-dialog";
import { api, type UserDto, type CampaignSummaryDto, type StatsDto, type PlanDto, type AuditLogDto, type PaymentDto } from "@/lib/client-api";
import TeamTab from "@/components/meridian/app/account-team-tab";
import AccountPlanTab from "@/components/meridian/app/account-plan-tab";
import DeveloperTab from "@/components/meridian/app/developer-tab";
import { cn } from "@/lib/utils";
import { PLANS } from "@/lib/plans";
import { hasSpecialPasswordCharacter } from "@/lib/password-policy";

export type AppRoute = "overview" | "campaigns" | "new" | "campaign" | "integrations" | "settings" | "command" | "waitlist" | "memory" | "crm" | "meeting" | "playbooks" | "prospects" | "team";

const workspaceGuides: Partial<Record<AppRoute, { title: string; description: string; next: string }>> = {
  campaigns: { title: "Campaign workspace", description: "Organize your target audiences and pick up research where you left off.", next: "Open a campaign to review its prospects and research progress." },
  new: { title: "Build a campaign", description: "Describe your buyer, refine your targeting and choose how to add prospects.", next: "Include roles, locations and buying signals for more useful results." },
  campaign: { title: "Campaign research", description: "Review prospects, check source evidence and prepare outreach in one place.", next: "Open a prospect brief to verify claims before drafting a message." },
  prospects: { title: "Prospect library", description: "Find people across your campaigns and follow their research and contact status.", next: "Search by name, role or company to find a saved lead." },
  integrations: { title: "Connected tools", description: "Connect your data providers and email tools to your Meridian workspace.", next: "Use your own provider credentials and review connection status here." },
  settings: { title: "Account center", description: "Manage your workspace, plan usage and team access.", next: "Review your active campaign and research allowances in Plan and billing." },
  command: { title: "Command center", description: "Review the actions that need attention across your workspace.", next: "Open the relevant campaign to continue your work." },
  team: { title: "Team dashboard", description: "Track how every rep is working the shared lead pool — calls, replies and meetings.", next: "Click a rep to review their leads and recent activity." },
  playbooks: { title: "Sales playbooks", description: "Keep repeatable targeting and outreach guidance in your workspace.", next: "Review your playbooks before starting a new campaign." },
  crm: { title: "CRM and analytics", description: "Track prospect status and campaign activity across your pipeline.", next: "Use the pipeline to identify leads that need a follow-up." },
  memory: { title: "Sales memory", description: "Keep useful workspace context available for future research.", next: "Review saved context as your targeting changes." },
  meeting: { title: "Meeting workspace", description: "Review meeting details and prepare for the next conversation.", next: "Check the prospect brief before your meeting." },
};

function WorkspaceGuide({ route }: { route: AppRoute }) {
  const guide = workspaceGuides[route];
  if (!guide) return null;
  return <details key={route} className="workspace-guide">
    <summary><BookOpen size={15} aria-hidden />{guide.title}<ChevronRight size={15} aria-hidden /></summary>
    <div>
      <p className="workspace-guide-description">{guide.description}</p>
      <p className="workspace-guide-next">{guide.next}</p>
    </div>
  </details>;
}

const ROUTE_TITLES: Partial<Record<AppRoute, string>> = {
  overview: "Overview",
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
  team: "Team Dashboard",
};

interface AppViewProps {
  user: UserDto;
  onUserUpdated: (user: UserDto) => void;
  onLogout: () => void;
  route: AppRoute;
  campaignId: string | null;
  navigate: (hash: string) => void;
}

export default function AppView({ user, onUserUpdated, onLogout, route, campaignId, navigate }: AppViewProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [accountUsage, setAccountUsage] = useState<{ activeCampaigns: number; campaignLimit: number; briefsUsed: number; briefLimit: number; plan: string; active: boolean } | null>(null);
  useEffect(() => { void fetch("/api/campaigns", { cache: "no-store" }).then(async (response) => { if (response.ok) setAccountUsage((await response.json()).usage); }); }, [route]);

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

  const navItems: { key: AppRoute; label: string; icon: React.ReactNode; target: string; isNew?: boolean; group: "Workspace" | "Intelligence" | "System" }[] = [
    { key: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" />, target: "#/app", group: "Workspace" },
    { key: "prospects", label: "Prospects", icon: <Users className="h-4 w-4" />, target: "#/app/prospects", group: "Workspace" },
    { key: "campaigns", label: "Campaigns", icon: <Target className="h-4 w-4" />, target: "#/app/campaigns", group: "Workspace" },
    { key: "command", label: "Command Center", icon: <Command className="h-4 w-4" />, target: "#/app/command", isNew: true, group: "Workspace" },
    { key: "team", label: "Team Dashboard", icon: <BarChart3 className="h-4 w-4" />, target: "#/app/team", isNew: true, group: "Workspace" },
    { key: "playbooks", label: "Playbooks", icon: <NotebookPen className="h-4 w-4" />, target: "#/app/playbooks", group: "Intelligence" },
    { key: "crm", label: "CRM & Analytics", icon: <BarChart3 className="h-4 w-4" />, target: "#/app/crm", isNew: true, group: "Intelligence" },
    { key: "memory", label: "Sales Memory", icon: <Brain className="h-4 w-4" />, target: "#/app/memory", isNew: true, group: "Intelligence" },
    { key: "integrations", label: "Integrations", icon: <Plug className="h-4 w-4" />, target: "#/app/integrations", group: "System" },
    { key: "settings", label: "Settings", icon: <Settings className="h-4 w-4" />, target: "#/app/settings", group: "System" },
  ];
  const NAV_GROUPS = ["Workspace", "Intelligence", "System"] as const;
  const memberAllowedKeys = ["campaigns", "prospects", "settings", "playbooks"];

  const isMember = user.accountRole === "MEMBER";
  useEffect(() => {
    if (isMember && !["campaigns", "campaign", "prospects", "settings", "playbooks"].includes(route)) navigate("#/app/campaigns");
  }, [isMember, route, navigate]);

  const sidebar = (
    <div className="flex min-h-full flex-col bg-everbg text-everink">
      {/* workspace switcher */}
      <div className="px-4 pt-5">
        <button
          type="button"
          onClick={() => {
            navigate("#/app");
            setMobileNavOpen(false);
          }}
          className="flex w-full items-center gap-2.5 rounded-xl border border-everline bg-panel px-3 py-2.5 text-left transition-colors hover:border-line2 focus-visible:outline-2 focus-visible:outline-ring"
          aria-label="Go to overview"
        >
          <MeridianLogo markOnly />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold leading-tight text-everink">Meridian</span>
            <span className="block truncate text-[11px] leading-tight text-evermuted">{user.company || "Workspace"}</span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 flex-none text-inkfaint" />
        </button>
      </div>

      {/* search */}
      <div className="px-4 pt-3">
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="flex w-full items-center gap-2.5 rounded-lg border border-everline bg-panel px-3 py-2 text-[13px] text-inkfaint transition-colors hover:border-line2 hover:text-inkmuted focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Search className="h-3.5 w-3.5" />
          Search workspace
          <kbd className="ml-auto rounded border border-everline bg-bgbg px-1.5 py-0.5 font-mono text-[9px] text-inkfaint">⌘K</kbd>
        </button>
      </div>

      <nav className="flex-1 px-3 pb-4" aria-label="Application navigation">
        {NAV_GROUPS.map((group) => {
          const items = navItems.filter(
            (item) => item.group === group && (!isMember || memberAllowedKeys.includes(item.key)),
          );
          if (items.length === 0) return null;
          return (
            <div key={group}>
              <p className="app-nav-group">{group}</p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const active =
                    (route === "overview" && item.key === "overview") ||
                    ((route === "campaigns" || route === "campaign" || route === "new" || route === "meeting") && item.key === "campaigns") ||
                    route === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        navigate(item.target);
                        setMobileNavOpen(false);
                      }}
                      className="app-nav-item focus-visible:outline-2 focus-visible:outline-ring"
                      data-active={active ? "true" : "false"}
                      aria-current={active ? "page" : undefined}
                    >
                      <span className="app-nav-icon">{item.icon}</span>
                      {item.label}
                      {item.isNew && (
                        <span className="ml-auto rounded-full bg-goldsoft px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-gold2">
                          new
                        </span>
                      )}
                      {item.key === "campaigns" && route === "new" && (
                        <span className="ml-auto rounded-full bg-goldsoft px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-gold2">new</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        {canSeeOwnerDashboard(user) && (
          <a href="/owner" className="app-nav-item mt-1 focus-visible:outline-2 focus-visible:outline-ring">
            <span className="app-nav-icon"><ShieldCheck className="h-4 w-4" aria-hidden /></span> Owner Dashboard
          </a>
        )}
      </nav>

      {/* plan usage */}
      <div className="px-3 pb-3">
        <div className="rounded-xl border border-everline bg-panel p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-evermuted">Current plan</p>
            <span className="rounded-full bg-goldsoft px-2 py-0.5 text-[10px] font-semibold capitalize text-gold2">
              {accountUsage?.plan || "Trial"}
            </span>
          </div>
          <div className="mt-3 space-y-2.5">
            <UsageBar label="Briefs this month" used={accountUsage?.briefsUsed ?? 0} limit={accountUsage?.plan === "unlimited" ? 999 : accountUsage?.briefLimit ?? 20} />
            <UsageBar label="Active campaigns" used={accountUsage?.activeCampaigns ?? 0} limit={accountUsage?.plan === "unlimited" ? 999 : accountUsage?.campaignLimit ?? 1} />
          </div>
          {accountUsage && !accountUsage.active && (
            <p className="mt-2 text-[11px] text-warning">Plan expired — existing data is still available.</p>
          )}
          {!isMember && (
            <Button size="sm" className="btn-lime mt-3 w-full rounded-lg" onClick={() => navigate("#/pricing")}>
              Manage plan <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* user card */}
      <div className="border-t border-everline px-3 py-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-goldsoft text-[11px] font-semibold text-gold2">
            {initialsOf(user.name || user.email)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12.5px] font-medium text-everink">{user.name || "Your account"}</span>
            <span className="block truncate text-[10.5px] text-evermuted">{user.email}</span>
          </span>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Log out"
            className="grid h-8 w-8 flex-none place-items-center rounded-lg text-evermuted transition-colors hover:bg-ink/5 hover:text-everink focus-visible:outline-2 focus-visible:outline-ring"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="meridian-app flex min-h-screen bg-bgbg">
      {/* Desktop sidebar */}
      <aside className="hidden w-[248px] flex-none border-r border-everline bg-everbg lg:block">
        {sidebar}
      </aside>

      {/* Mobile top bar + sheet */}
      <div className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-everline bg-everbg/95 px-4 text-everink backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="text-everink hover:bg-[rgba(235,228,244,0.08)] hover:text-everink" aria-label="Open navigation menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="meridian-app w-[280px] overflow-y-auto border-everline bg-everbg p-0 [&>button]:hidden">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              {sidebar}
            </SheetContent>
          </Sheet>
          <MeridianLogo markOnly />
        </div>
        <Button size="sm" className="btn-lime rounded-full" onClick={() => navigate(isMember ? "#/app/campaigns" : "#/app/new")}>
          <Plus className="h-3.5 w-3.5" /> Campaign
        </Button>
      </div>

      {/* Main */}
      <main className="min-w-0 flex-1 pb-16 lg:pb-0">
        {/* Desktop top bar — breadcrumb, global search, usage, account */}
        <header className="app-topbar px-5 xl:px-7 max-lg:hidden">
          <div className="flex min-w-0 items-center gap-2 text-[13px]">
            <button
              type="button"
              onClick={() => navigate("#/app")}
              className="text-inkfaint transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
            >
              Workspace
            </button>
            <span className="text-inkfaint/50" aria-hidden>/</span>
            <span className="truncate font-medium text-ink">{ROUTE_TITLES[route] ?? "Workspace"}</span>
          </div>
          <div className="flex flex-none items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex h-8 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-[12.5px] text-inkfaint transition-colors hover:border-line2 hover:text-inkmuted focus-visible:outline-2 focus-visible:outline-ring"
              aria-label="Search workspace"
            >
              <Search className="h-3.5 w-3.5" />
              Search
              <kbd className="font-mono text-[10px] text-inkfaint/80">⌘K</kbd>
            </button>
            {accountUsage && (
              <span
                className="hidden h-8 items-center gap-1.5 rounded-lg border border-line bg-panel px-3 font-mono text-[11px] text-inkmuted xl:flex"
                title="Research briefs used this month"
              >
                <Flame className="h-3.5 w-3.5 text-gold" />
                {accountUsage.briefsUsed}/{accountUsage.plan === "unlimited" ? "∞" : accountUsage.briefLimit} briefs
              </span>
            )}
            {!isMember && (
              <Button size="sm" className="h-8 rounded-lg px-3" onClick={() => navigate("#/app/new")}>
                <Plus className="h-3.5 w-3.5" /> New campaign
              </Button>
            )}
            <button
              type="button"
              onClick={() => navigate("#/app/settings")}
              className="flex items-center gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-ring"
              aria-label="Account settings"
            >
              <span className="grid h-7 w-7 place-items-center rounded-full bg-goldsoft text-[10px] font-semibold text-gold2">
                {initialsOf(user.name || user.email)}
              </span>
              <span className="hidden text-[12.5px] font-medium text-ink xl:block">
                {(user.name || user.email).split(" ")[0]}
              </span>
              <ChevronDown className="h-3 w-3 text-inkfaint" />
            </button>
          </div>
        </header>

        <div className="relative pt-16 lg:pt-0">
          {/* Cool wash behind the tool — flat and neutral */}
          <div className="tool-aurora" aria-hidden />
          <div key={`${route}-${campaignId ?? ""}`} className="view-enter relative">
            <WorkspaceGuide route={route} />
            {route === "overview" && <><ResearchHandoffCard navigate={navigate} /><Overview user={user} navigate={navigate} /></>}
            {route === "prospects" && <ProspectsWorkspace navigate={navigate} />}
            {route === "command" && <CommandCenterView navigate={navigate} />}
            {route === "team" && (user.accountRole === "MEMBER" ? <Overview user={user} navigate={navigate} /> : <TeamDashboardLazy navigate={navigate} />)}
            {route === "playbooks" && <PlaybooksView />}
            {route === "crm" && <CrmLazy navigate={navigate} />}
            {route === "meeting" && campaignId && <MeetingRoomLazy bookingId={campaignId} navigate={navigate} />}
            {route === "campaigns" && <CampaignsList navigate={navigate} />}
            {route === "waitlist" && user.isOwner === true && <WaitlistView />}
            {route === "waitlist" && user.isOwner !== true && <Overview user={user} navigate={navigate} />}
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

      <CommandPaletteLazy
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        navigate={navigate}
        onLogout={onLogout}
        isAdmin={user.accountRole !== "MEMBER"}
      />
    </div>
  );
}

function UsageStat({ label, limit }: { label: string; used?: number; limit: number }) {
  const [used, setUsed] = useState<number | null>(null);
  useEffect(() => {
    api
      .getStats()
      .then((r) => setUsed(r.stats.campaigns))
      .catch(() => setUsed(0));
  }, []);
  return (
    <UsageBar label={label} used={used ?? 0} limit={limit >= 999 ? 999 : limit} />
  );
}

/* Lazy-load heavy views */
const IntegrationsView = dynamicImport(() => import("@/components/meridian/app/integrations-view"), { loading: () => <Spinner className="mx-auto mt-16" /> });
const CommandCenterView = dynamicImport(() => import("@/components/meridian/app/command-center-view"), { loading: () => <Spinner className="mx-auto mt-16" /> });
const PlaybooksView = dynamicImport(() => import("@/components/meridian/app/playbooks-view"), { loading: () => <Spinner className="mx-auto mt-16" /> });
const WaitlistView = dynamicImport(() => import("@/components/meridian/app/waitlist-view"), { loading: () => <Spinner className="mx-auto mt-16" /> });

const ProspectsWorkspace = dynamicImport(() => import("@/components/meridian/app/prospects-workspace"), {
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
const TeamDashboardLazy = dynamicImport(() => import("@/components/meridian/app/team-dashboard"), {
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
/* Overview                                                            */
/* ------------------------------------------------------------------ */

function Overview({ user, navigate }: { user: UserDto; navigate: (hash: string) => void }) {
  const [stats, setStats] = useState<StatsDto | null>(null);
  const [plan, setPlan] = useState<PlanDto | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignSummaryDto[] | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .getStats()
      .then((s) => {
        if (!alive) return;
        setStats(s.stats);
        setPlan(s.plan);
      })
      .catch(() => undefined);
    api
      .listCampaigns()
      .then((c) => {
        if (alive) setCampaigns(c.campaigns);
      })
      .catch(() => {
        if (alive) setCampaigns([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = (user.name || user.email).split(" ")[0];
  const current = campaigns?.find(campaign => campaign.status === "active");

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-8">
      <header className="workspace-enter flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[clamp(22px,2.4vw,30px)] font-semibold tracking-[-0.02em] text-ink">
            {greeting}, {firstName}.
          </h1>
          <p className="mt-1.5 text-sm text-inkmuted">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
            {" "}· Track campaigns and pick up prospect research.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {current && (
            <Button variant="outline" className="bg-panel" onClick={() => navigate(`#/app/campaigns/${current.id}`)}>
              <span className="max-w-[220px] truncate">Continue {current.name}</span>
              <ChevronRight className="size-4" />
            </Button>
          )}
          <Button onClick={() => navigate("#/app/new")}>
            <Plus className="size-4" /> New campaign
          </Button>
        </div>
      </header>

      <WorkflowGuide />
      <WorkspaceMetrics stats={stats} campaignLimit={plan?.campaigns} />

      {/* Pipeline analytics */}
      {stats && <PipelineAnalytics stats={stats} />}

      {/* Quick actions */}
      <div className="workspace-stagger mt-6 grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => navigate("#/app/new")}
          className="workspace-action group rounded-2xl border border-goldline bg-goldsoft p-4 text-left transition-colors hover:border-gold focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Sparkles className="h-4 w-4 text-gold" />
          <p className="mt-2.5 font-medium tracking-tight">New campaign</p>
          <p className="mt-1 text-xs text-inkmuted">Describe your ICP — AI does the rest</p>
          <ArrowUpRight className="mt-2 h-3.5 w-3.5 text-gold transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </button>
        <button
          type="button"
          onClick={() => navigate("#/app/prospects")}
          className="workspace-action group rounded-2xl border border-line p-4 text-left transition-colors hover:border-line2 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ListChecks className="h-4 w-4 text-inkmuted" />
          <p className="mt-2.5 font-medium tracking-tight">Work your prospects</p>
          <p className="mt-1 text-xs text-inkmuted">Review briefs and start dialing</p>
          <ArrowUpRight className="mt-2 h-3.5 w-3.5 text-inkfaint transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </button>
        <button
          type="button"
          onClick={() => navigate("#/app/integrations")}
          className="workspace-action group rounded-2xl border border-line p-4 text-left transition-colors hover:border-line2 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Plug className="h-4 w-4 text-inkmuted" />
          <p className="mt-2.5 font-medium tracking-tight">Connect data</p>
          <p className="mt-1 text-xs text-inkmuted">Apollo & Lusha with your own keys</p>
          <ArrowUpRight className="mt-2 h-3.5 w-3.5 text-inkfaint transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </button>
      </div>

      {/* Plan usage */}
      {plan && stats && (
        <div className="glass mt-6 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="font-medium tracking-tight">
              {plan.name} plan usage
            </p>
            {plan.id === "free" ? (
              <Button size="sm" onClick={() => navigate("#/checkout?plan=pro")}>
                Upgrade to Pro <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Badge variant="outline" className="border-goldline bg-goldsoft font-mono text-[10px] uppercase tracking-wider text-gold">
                {plan.name}
              </Badge>
            )}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <UsageBar label="Research runs this month" used={stats.researchRunsThisMonth} limit={plan.monthlyLeads} />
            {plan.monthlyWebProspects !== undefined && <UsageBar label="Web prospects this month" used={stats.webProspectsThisMonth} limit={plan.monthlyWebProspects} />}
            <UsageBar label="Active campaigns" used={stats.campaigns} limit={plan.campaigns >= 999 ? 999 : plan.campaigns} />
            <UsageBar label="Avg priority score" used={stats.avgScore} limit={100} />
          </div>
        </div>
      )}

      {/* Recent campaigns */}
      <div className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold tracking-tight">Recent campaigns</h2>
          <Button variant="ghost" size="sm" className="text-inkmuted" onClick={() => navigate("#/app/campaigns")}>
            View all <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
        <div className="mt-4 space-y-3">
          {campaigns === null ? (
            <div className="flex justify-center py-10">
              <Spinner className="text-gold" />
            </div>
          ) : campaigns.length === 0 ? (
            <EmptyState
              icon={<Target className="h-5 w-5" />}
              title="No campaigns yet"
              description="Create a campaign for what you sell, import your leads, then choose who to research. Each brief helps you check fit and prepare an email."
              action={
                <Button onClick={() => navigate("#/app/new")}>
                  <Plus className="h-4 w-4" /> New campaign
                </Button>
              }
            />
          ) : (
            campaigns.slice(0, 3).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => navigate(`#/app/campaigns/${c.id}`)}
                className="glass flex w-full items-center justify-between gap-4 rounded-2xl p-4 text-left transition-colors hover:border-line2 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium tracking-tight">{c.name}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-inkfaint">
                    <span>{c.prospectCount} prospects</span>
                    <span className="text-gold">{c.hot} hot</span>
                    <span>{c.researched} researched</span>
                    {c.sourceMix && <SourceChip source={c.sourceMix.split(",")[0]?.trim() || "ai"} />}
                  </div>
                </div>
                <div className="flex flex-none items-center gap-2">
                  {c.hot > 0 && <TierBadge tier="hot" />}
                  <ChevronRight className="h-4 w-4 text-inkfaint" />
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pipeline analytics (funnel, score distribution, weekly cadence)     */
/* ------------------------------------------------------------------ */

function PipelineAnalytics({ stats }: { stats: StatsDto }) {
  const total = stats.funnel[0]?.value || 0;
  const funnel = stats.funnel;

  return (
    <div className="pipeline-overview mt-6 grid gap-3 lg:grid-cols-3">
      {/* Conversion funnel */}
      <div className="glass rounded-2xl p-5 lg:col-span-1">
        <div className="flex items-center justify-between">
          <p className="mono-label text-[9px]">PIPELINE FUNNEL</p>
          <TrendingUp className="h-3.5 w-3.5 text-inkfaint" />
        </div>
        <div className="mt-4 space-y-3">
          {funnel.map((f, i) => {
            const prev = i === 0 ? null : funnel[i - 1].value;
            const conv = prev && prev > 0 ? Math.round((f.value / prev) * 100) : 100;
            const width = total > 0 ? Math.min((f.value / total) * 100, 100) : 0;
            return (
              <div key={f.stage}>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-inkmuted">{f.stage}</span>
                  <span className="font-mono tabular-nums text-inkfaint">
                    {f.value}
                    {i > 0 && prev !== null && prev > 0 ? <span className="ml-1.5 text-gold">{conv}%</span> : ""}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink/10">
                  <div
                    className={cn("h-full rounded-full transition-all", i === funnel.length - 1 ? "bg-gold" : "bg-gold/50")}
                    style={{ width: `${width}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        {funnel[0]?.value === 0 && (
          <p className="mt-3 text-xs text-inkfaint">Add leads to a campaign to see your funnel.</p>
        )}
      </div>

      {/* Score distribution */}
      <div className="glass rounded-2xl p-5 lg:col-span-1">
        <p className="mono-label text-[9px]">PRIORITY SCORE SPREAD</p>
        <div className="mt-4 flex h-[120px] items-stretch gap-2.5">
          {stats.scoreDistribution.map((d) => {
            const max = Math.max(...stats.scoreDistribution.map((x) => x.count), 1);
            const pct = (d.count / max) * 100;
            const isHot = d.bucket === "85-100";
            return (
              <div key={d.bucket} className="flex flex-1 flex-col items-center gap-1.5" title={`${d.label}: ${d.count}`}>
                <span className={cn("font-mono text-[10px] tabular-nums", isHot && d.count > 0 ? "text-gold" : "text-inkfaint")}>{d.count || ""}</span>
                <div className="flex w-full flex-1 items-end">
                  <div
                    className={cn("w-full rounded-t-md transition-all", isHot ? "bg-gold/80" : "bg-ink/15")}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="font-mono text-[8.5px] text-inkfaint">{d.bucket}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[10px] text-inkfaint">85+ = call today. 75-84 = call this week.</p>
      </div>

      <WeeklyActivity days={stats.weekly} />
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
    <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="mono-label">PIPELINE</p>
          <h1 className="mt-2 text-[clamp(22px,2.4vw,30px)] font-semibold tracking-[-0.02em] text-ink">Campaigns</h1>
        </div>
        <Button onClick={() => navigate("#/app/new")}>
          <Plus className="h-4 w-4" /> New campaign
        </Button>
      </div>

      {campaigns && campaigns.length > 0 && <div className="campaign-tools">
        <label className="relative min-w-0 flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-inkmuted" />
          <Input className="pl-9" type="search" placeholder="Search by name or brief" aria-label="Search campaigns"
            value={search} onChange={event => setSearch(event.target.value)} />
        </label>
        <select className="rounded-lg border border-line2 bg-panel px-3 text-sm" aria-label="Sort campaigns"
          value={sort} onChange={event => setSort(event.target.value)}>
          <option value="recent">Most recent</option>
          <option value="hot">Most hot leads</option>
          <option value="score">Highest average score</option>
        </select>
        <span role="status" className="text-sm text-inkmuted">{matches.length} of {campaigns.length}</span>
      </div>}

      <div className="mt-5 space-y-3">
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
          </div> : matches.map((c) => (
            <div key={c.id} className="campaign-row glass rounded-2xl p-4 transition-colors hover:border-line2 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => navigate(`#/app/campaigns/${c.id}`)}
                  className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <div className="flex items-center gap-2.5">
                    <h3 className="truncate font-semibold tracking-tight">{c.name}</h3>
                    <Badge
                      variant="outline"
                      className={cn(
                        "flex-none border-line font-mono text-[9px] uppercase tracking-widest",
                        c.status === "active" ? "text-gold" : c.status === "analyzing" ? "text-gold2" : "text-inkfaint"
                      )}
                    >
                      {c.status}
                    </Badge>
                  </div>
                  <p className="mt-1.5 line-clamp-1 text-sm text-inkmuted">{c.brief}</p>
                </button>
                <div className="flex flex-none items-center gap-2">
                  {/* Edit name / brief / targeting without opening the campaign */}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-inkfaint hover:text-gold"
                    onClick={() => setEditTarget(c)}
                    aria-label={`Edit campaign ${c.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span className="sr-only">Edit campaign</span>
                  </Button>
                  <Button variant="ghost" size="sm" className="text-inkfaint hover:text-destructive" onClick={() => setConfirmId(c.id)} disabled={deleting === c.id}>
                    {deleting === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                    <span className="sr-only">Delete campaign</span>
                  </Button>
                  <Button variant="outline" size="sm" className="border-line2" onClick={() => navigate(`#/app/campaigns/${c.id}`)}>
                    Open <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <Separator className="my-3.5" />
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                <ListStat label="Leads" value={c.prospectCount} />
                <ListStat label="Hot" value={c.hot} accent />
                <ListStat label="Warm" value={c.warm} />
                <ListStat label="Researched" value={c.researched} />
                <ListStat label="Contacted" value={c.contacted} />
                <ListStat label="Avg score" value={c.avgScore || "—"} />
              </div>
              {c.prospectCount > 0 && <div className="campaign-progress" role="progressbar"
                aria-label={`Leads researched in ${c.name}`} aria-valuemin={0} aria-valuemax={c.prospectCount} aria-valuenow={c.researched}>
                <span style={{width: Math.min(100, 100 * c.researched / c.prospectCount) + "%"}} />
              </div>}
            </div>
          ))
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
      <p className="mono-label text-[8.5px]">{label}</p>
      <p className={cn("mt-1 font-mono text-lg font-medium tabular-nums", accent && Number(value) > 0 && "text-gold")}>{value}</p>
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
    <div className="mx-auto max-w-[820px] px-4 py-8 sm:px-8">
      <p className="mono-label">ACCOUNT</p>
      <h1 className="mt-2 text-[clamp(22px,2.4vw,30px)] font-semibold tracking-[-0.02em] text-ink">Settings</h1>

      <Tabs value={tab} onValueChange={setTab} className="mt-6">
        <TabsList className="h-auto max-w-full flex-wrap justify-start bg-ink/5">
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
          <Input id="settings-name" className="border-line2 bg-ink/5" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Cooper" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="settings-company">Company</Label>
          <Input id="settings-company" className="border-line2 bg-ink/5" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Acme Inc" />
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
        onClick={() => (window.location.hash = "#/app/integrations")}
        className="mt-4 text-xs text-inkmuted underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      >
        Manage Apollo & Lusha integrations →
      </button>
    </div>
  );
}

function PlanTab({
  user,
  onUserUpdated,
  navigate,
}: {
  user: UserDto;
  onUserUpdated: (u: UserDto) => void;
  navigate: (hash: string) => void;
}) {
  const [stats, setStats] = useState<StatsDto | null>(null);
  const [payments, setPayments] = useState<PaymentDto[] | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const loadPayments = useCallback(() => {
    api
      .getPayments()
      .then((r) => setPayments(r.payments))
      .catch(() => setPayments([]));
  }, []);

  useEffect(() => {
    api
      .getStats()
      .then((r) => setStats(r.stats))
      .catch(() => undefined);
    loadPayments();
  }, [loadPayments]);

  const plan = PLANS[(user.plan as keyof typeof PLANS) in PLANS ? (user.plan as keyof typeof PLANS) : "free"];
  const isPaid = user.plan === "pro" || user.plan === "scale";

  async function cancelSubscription() {
    setCancelling(true);
    try {
      const { user: updated } = await api.cancelPlan();
      onUserUpdated(updated);
      loadPayments();
    } finally {
      setCancelling(false);
      setCancelOpen(false);
    }
  }

  return (
    <div className="mt-4 space-y-5">
      {/* current plan */}
      <div className="glass rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold tracking-tight">Plan &amp; billing</h2>
            <p className="mt-1 text-xs text-inkfaint">
              {isPaid
                ? "Your subscription is active — limits are live across the product."
                : "You are on the Free plan. Upgrade whenever you need more volume."}
            </p>
          </div>
          <Badge variant="outline" className="border-goldline bg-goldsoft font-mono text-[10px] uppercase tracking-wider text-gold">
            Current: {plan.name}
          </Badge>
        </div>

        {stats && (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <UsageBar label="Campaigns" used={stats.campaigns} limit={plan.campaigns} />
            <UsageBar label="Research runs this month" used={stats.researchRunsThisMonth} limit={plan.monthlyLeads} />
            {plan.monthlyWebProspects !== undefined && <UsageBar label="Web prospects this month" used={stats.webProspectsThisMonth} limit={plan.monthlyWebProspects} />}
          </div>
        )}

        {isPaid && (
          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
            <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="ghost" className="text-inkmuted hover:text-destructive">
                  Cancel subscription
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="border-line bg-bg2">
                <AlertDialogHeader>
                  <AlertDialogTitle>Cancel your subscription?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Your account moves back to the Free plan immediately. Nothing is deleted —
                    campaigns, leads and research stay exactly where they are; anything above Free
                    limits simply becomes read-only until you upgrade again.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep {plan.name}</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    disabled={cancelling}
                    onClick={(e) => {
                      e.preventDefault();
                      void cancelSubscription();
                    }}
                  >
                    {cancelling && <Loader2 className="h-4 w-4 animate-spin" />}
                    Cancel subscription
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </div>

      {/* upgrade paths */}
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(PLANS) as Array<keyof typeof PLANS>)
          .filter((key) => key !== user.plan)
          .map((key) => {
            const p = PLANS[key];
            const isDowngrade = key === "free";
            return (
              <div key={key} className={cn("rounded-2xl border p-4", p.highlight ? "border-goldline/70 bg-goldsoft/40" : "border-line")}>
                <div className="flex items-center justify-between">
                  <p className="font-medium tracking-tight">{p.name}</p>
                  <p className="font-mono text-sm">
                    {p.price === 0 ? "Free" : `$${p.price}`}
                    <span className="text-xs text-inkfaint">/mo</span>
                  </p>
                </div>
                <ul className="mt-2.5 space-y-1.5 text-xs text-inkmuted">
                  {p.features.slice(0, 4).map((f) => (
                    <li key={f}>· {f}</li>
                  ))}
                </ul>
                {!isDowngrade && (
                  <Button
                    size="sm"
                    variant={p.highlight ? "default" : "outline"}
                    className="mt-3.5 w-full"
                    onClick={() => navigate(`#/checkout?plan=${key}`)}
                  >
                    Upgrade to {p.name}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Button>
                )}
                {isDowngrade && !isPaid && (
                  <p className="mt-3.5 font-mono text-[10px] uppercase tracking-widest text-inkfaint">
                    Included with your account
                  </p>
                )}
              </div>
            );
          })}
      </div>

      {/* payment history */}
      <div className="glass rounded-2xl p-5 sm:p-6">
        <h2 className="font-semibold tracking-tight">Payment history</h2>
        {payments === null ? (
          <p className="mt-3 text-xs text-inkfaint">Loading…</p>
        ) : payments.length === 0 ? (
          <p className="mt-3 text-xs text-inkfaint">
            No payments yet. Your Free plan costs nothing — receipts for upgrades will appear here.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium tracking-tight">
                    {p.plan === "pro" ? "Pro" : p.plan === "scale" ? "Scale" : p.plan} plan —{" "}
                    {p.cycle === "annual" ? "annual" : "monthly"}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[10px] text-inkfaint">
                    {p.reference} · {new Date(p.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm tabular-nums">${(p.amount / 100).toFixed(2)}</span>
                  <Badge variant="outline" className="border-goldline bg-goldsoft font-mono text-[9px] uppercase tracking-wider text-gold">
                    {p.status}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs text-inkfaint">
          Billing runs through the sandbox provider in this launch environment — subscriptions
          activate instantly without charging a card. Connect Stripe for live payments.
        </p>
      </div>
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
              className="border-line2 bg-ink/5"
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
              className="border-line2 bg-ink/5"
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
              className="border-line2 bg-ink/5"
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
