"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard,
  Target,
  Plus,
  Plug,
  Settings,
  ShieldCheck,
  Search,
  Flame,
  Building2,
  FileText,
  LogOut,
  BrainCircuit,
  Users,
  Brain,
  NotebookPen,
  BarChart3,
  TrendingUp,
} from "lucide-react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { api, type CampaignSummaryDto } from "@/lib/client-api";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  navigate: (hash: string) => void;
  onLogout: () => void;
}

const ACTIVITY_ICON: Record<string, React.ReactNode> = {
  overview: <LayoutDashboard className="h-4 w-4 text-inkmuted" />,
  command: <BrainCircuit className="h-4 w-4 text-inkmuted" />,
  campaigns: <Target className="h-4 w-4 text-inkmuted" />,
  waitlist: <Users className="h-4 w-4 text-inkmuted" />,
  new: <Plus className="h-4 w-4 text-inkmuted" />,
  integrations: <Plug className="h-4 w-4 text-inkmuted" />,
  settings: <Settings className="h-4 w-4 text-inkmuted" />,
  memory: <Brain className="h-4 w-4 text-inkmuted" />,
  security: <ShieldCheck className="h-4 w-4 text-inkmuted" />,
};

/* Shared item treatment — soft forest tint fill + hairline goldline ring on selection */
const ITEM_CLS =
  "border border-transparent data-[selected=true]:border-goldline data-[selected=true]:bg-goldsoft data-[selected=true]:text-ink";

/* Mono-label group headings (uppercase, wide tracking) */
const GROUP_CLS =
  "[&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.18em] [&_[cmdk-group-heading]]:text-inkfaint";

export default function CommandPalette({ open, onOpenChange, navigate, onLogout }: CommandPaletteProps) {
  const [campaigns, setCampaigns] = useState<CampaignSummaryDto[] | null>(null);

  useEffect(() => {
    if (!open || campaigns !== null) return;
    api
      .listCampaigns()
      .then((c) => setCampaigns(c.campaigns))
      .catch(() => setCampaigns([]));
  }, [open, campaigns]);

  const run = useCallback(
    (hash: string) => {
      onOpenChange(false);
      navigate(hash);
    },
    [navigate, onOpenChange]
  );

  const hotLeads = useMemo(
    () => (campaigns || []).reduce((acc, c) => acc + c.hot, 0),
    [campaigns]
  );

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      className="rounded-3xl border-[#d8dcef] bg-white shadow-[0_32px_90px_-24px_rgba(12,13,18,0.42)]"
    >
      <CommandInput placeholder="Search campaigns, jump to a page…" />
      <CommandList className="max-h-[380px]">
        <CommandEmpty>No results found.</CommandEmpty>

        <CommandGroup heading="Go to" className={GROUP_CLS}>
          <CommandItem className={ITEM_CLS} onSelect={() => run("#/app")}>
            {ACTIVITY_ICON.overview} Home
          </CommandItem>
          <CommandItem className={ITEM_CLS} onSelect={() => run("#/app/prospects")}>
            <Users className="h-4 w-4 text-inkmuted" /> Prospects
          </CommandItem>
          <CommandItem className={ITEM_CLS} onSelect={() => run("#/app/command")}>
            {ACTIVITY_ICON.command} Command Center
          </CommandItem>
          <CommandItem className={ITEM_CLS} onSelect={() => run("#/app/campaigns")}>
            {ACTIVITY_ICON.campaigns} Campaigns
          </CommandItem>
          <CommandItem className={ITEM_CLS} onSelect={() => run("#/app/playbooks")}>
            <NotebookPen className="h-4 w-4 text-inkmuted" /> Playbooks
          </CommandItem>
          <CommandItem className={ITEM_CLS} onSelect={() => run("#/app/insights")}>
            <TrendingUp className="h-4 w-4 text-inkmuted" /> Insights
          </CommandItem>
          <CommandItem className={ITEM_CLS} onSelect={() => run("#/app/crm")}>
            <BarChart3 className="h-4 w-4 text-inkmuted" /> CRM & Analytics
          </CommandItem>
          <CommandItem className={ITEM_CLS} onSelect={() => run("#/app/memory")}>
            {ACTIVITY_ICON.memory} Sales Memory
          </CommandItem>
          <CommandItem className={ITEM_CLS} onSelect={() => run("#/app/waitlist")}>
            {ACTIVITY_ICON.waitlist} Waitlist
          </CommandItem>
          <CommandItem className={ITEM_CLS} onSelect={() => run("#/app/new")}>
            {ACTIVITY_ICON.new} New campaign
          </CommandItem>
          <CommandItem className={ITEM_CLS} onSelect={() => run("#/app/integrations")}>
            {ACTIVITY_ICON.integrations} Integrations
          </CommandItem>
          <CommandItem className={ITEM_CLS} onSelect={() => run("#/app/settings")}>
            {ACTIVITY_ICON.settings} Settings
          </CommandItem>
          <CommandItem className={ITEM_CLS} onSelect={() => run("#/app/settings?tab=security")}>
            {ACTIVITY_ICON.security} Security & audit log
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Campaigns" className={GROUP_CLS}>
          {campaigns === null && (
            <div className="flex items-center gap-2 px-3 py-2 text-xs text-inkfaint">
              <Search className="h-3.5 w-3.5 animate-pulse" /> Loading campaigns…
            </div>
          )}
          {campaigns?.length === 0 && (
            <div className="px-3 py-2 text-xs text-inkfaint">No campaigns yet.</div>
          )}
          {campaigns?.map((c) => (
            <CommandItem key={c.id} className={ITEM_CLS} onSelect={() => run(`#/app/campaigns/${c.id}`)} value={`campaign-${c.name}-${c.id}`}>
              <Target className="h-4 w-4 text-inkmuted" />
              <span className="truncate">{c.name}</span>
              <span className="ml-auto flex items-center gap-2 text-[10px] font-mono text-inkfaint">
                {c.hot > 0 && (
                  <span className="inline-flex items-center gap-1 text-[var(--heat)]">
                    <Flame className="h-3 w-3" /> {c.hot}
                  </span>
                )}
                <span>{c.prospectCount} leads</span>
              </span>
            </CommandItem>
          ))}
        </CommandGroup>

        {campaigns && campaigns.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Actions" className={GROUP_CLS}>
              {hotLeads > 0 && (
                <CommandItem className={ITEM_CLS} onSelect={() => run("#/app/prospects")}>
                  <Flame className="h-4 w-4 text-[var(--heat)]" /> Work your {hotLeads} hot lead{hotLeads === 1 ? "" : "s"}
                </CommandItem>
              )}
              <CommandItem className={ITEM_CLS} onSelect={() => run("#/app/campaigns")}>
                <Building2 className="h-4 w-4 text-inkmuted" /> Review researched briefs
              </CommandItem>
              <CommandItem
                className={ITEM_CLS}
                onSelect={() => {
                  onOpenChange(false);
                  onLogout();
                }}
              >
                <LogOut className="h-4 w-4 text-inkmuted" /> Sign out
              </CommandItem>
            </CommandGroup>
          </>
        )}

        <div className="border-t border-line px-3 py-2">
          <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-widest text-inkfaint">
            <FileText className="h-3 w-3" /> {campaigns ? `${campaigns.length} campaigns indexed` : "indexing…"}
          </p>
        </div>
      </CommandList>
    </CommandDialog>
  );
}
