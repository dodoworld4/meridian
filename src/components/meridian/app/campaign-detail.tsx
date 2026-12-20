"use client";

import { EvidenceText } from "@/components/meridian/evidence-text";
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  BrainCircuit,
  Plus,
  Download,
  Loader2,
  Search,
  MoreHorizontal,
  Pencil,
  PhoneCall,
  Trash2,
  X,
  Flame,
  CheckCircle2,
  ChevronDown,
  FileText,
  Sparkles,
  AlertCircle,
  Send,
  MessageSquare,
  CalendarDays,
  Link2,
  Users,
  User,
  ClipboardPaste,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ResearchProgress } from "@/components/meridian/app/research-progress";
import { WorkflowGuide } from "./workflow-guide";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Radar } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ScoreRing, ScoreChip, TierBadge, StatusBadge, SourceChip, PriorityHint, EmptyState, Spinner, initialsOf, PublicEmailChip, publicEmailSource } from "@/components/meridian/app/ui-bits";
import ProspectDrawer from "@/components/meridian/app/prospect-drawer";
import CampaignEditDialog from "@/components/meridian/app/campaign-edit-dialog";
import OutreachTab from "@/components/meridian/app/outreach-tab";
import RepliesTab from "@/components/meridian/app/replies-tab";
import MeetingsTab from "@/components/meridian/app/meetings-tab";
import SignalsPanel from "@/components/meridian/app/signals-panel";
import BookingTab from "@/components/meridian/app/booking-tab";
import { useUiStore } from "@/components/meridian/app/store";
import { api, parseLeadFile, parseLeadText, rowsToImport, describeTeamDuplicates, type ParsedFile, type ProspectPatch, type ProspectDto, type CampaignDto, type UserDto, type OutreachDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

const CSV_FIELD_LABELS: Record<string, string> = {
  name: "Prospect name",
  company: "Company name",
  title: "Job title",
  email: "Email",
  phone: "Phone",
  location: "Location",
  industry: "Industry",
  companySize: "Company size",
  website: "Website",
  linkedinUrl: "LinkedIn",
};

export default function CampaignDetail({ campaignId, user, navigate }: { campaignId: string; user: UserDto; navigate: (hash: string) => void }) {
  const { toast } = useToast();
  const setAutoResearch = useUiStore((s) => s.setAutoResearch);
  const autoResearchId = useUiStore((s) => s.autoResearchCampaignId);

  const [campaign, setCampaign] = useState<CampaignDto | null>(null);
  const [prospects, setProspects] = useState<ProspectDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [tierFilter, setTierFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("score");
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [oneLeadOpen, setOneLeadOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [assignee, setAssignee] = useState("");
  const [members, setMembers] = useState<{ id: string; name: string | null; email: string; accountRole: string }[]>([]);
  const [exporting, setExporting] = useState(false);
  const [outreachRows, setOutreachRows] = useState<OutreachDto[] | null>(null);
  const [meetingsCount, setMeetingsCount] = useState(0);
  const [bookingCount, setBookingCount] = useState(0);

  const refreshCounts = useCallback(() => {
    return Promise.all([api.listOutreach(campaignId), api.listMeetings(campaignId), api.getCampaignBooking(campaignId)]).then(([o, m, b]) => {
      setOutreachRows(o.outreach);
      setMeetingsCount(m.meetings.length);
      setBookingCount(b.bookings.filter((x) => x.status === "scheduled").length);
    }).catch(() => {
      setOutreachRows([]);
      setMeetingsCount(0);
      setBookingCount(0);
    });
  }, [campaignId]);

  // research loop state
  const [researching, setResearching] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, failed: 0 });
  const [singleResearch, setSingleResearch] = useState<ProspectDto | null>(null);
  const [stopping, setStopping] = useState(false);
  const researchLock = useRef(false);
  const stopRef = useRef(false);

  // Team pool: admins get the member list for assignment controls.
  useEffect(() => {
    if (user.accountRole === "MEMBER") return;
    fetch("/api/account-team/invites")
      .then(async (res) => (res.ok ? (await res.json()) as { members: { id: string; name: string | null; email: string; accountRole: string }[] } : null))
      .then((team) => team && setMembers(team.members))
      .catch(() => undefined);
  }, [user.accountRole]);

  const refresh = useCallback(() => {
    return api.getCampaign(campaignId).then(({ campaign, prospects }) => {
      setCampaign(campaign);
      setProspects(prospects);
      return prospects;
    }).catch((err) => {
      toast({ title: "Could not load campaign", description: err instanceof Error ? err.message : "", variant: "destructive" });
      return [];
    }).finally(() => {
      setLoading(false);
    });
  }, [campaignId, toast]);

  useEffect(() => {
    void refresh();
    void refreshCounts();
  }, [refresh, refreshCounts]);

  const pending = useMemo(() => prospects.filter((p) => p.status === "new" || p.status === "researching"), [prospects]);

  const runResearchLoop = useCallback(
    async (targets: ProspectDto[]) => {
      const ids = targets.filter((p) => p.status === "new" || p.status === "researching").map((p) => p.id);
      if (researchLock.current || !ids.length) return;
      researchLock.current = true;
      stopRef.current = false;
      setResearching(true);
      setStopping(false);
      let done = 0;
      let failed = 0;
      setProgress({ done, failed, total: ids.length });
      try {
        for (let offset = 0; offset < ids.length && !stopRef.current; offset += 3) {
          const chunk = ids.slice(offset, offset + 3);
          const result = await api.researchBatch(campaignId, chunk);
          done += result.researched;
          const retryIds = result.results.filter((r) => !r.ok).map((r) => r.id);
          let saved = result.researched;
          if (retryIds.length && !stopRef.current) {
            const retry = await api.researchBatch(campaignId, retryIds);
            saved += retry.researched;
            done += retry.researched;
          }
          failed += chunk.length - saved;
          setProgress({ done, failed, total: ids.length });
          await refresh();
          if (!saved && retryIds.length === chunk.length) break;
        }
        toast({
          title: stopRef.current ? "Research stopped" : done === ids.length ? "Research complete" : "Research finished with incomplete leads",
          description: `${done} of ${ids.length} briefs saved.`,
        });
      } catch (err) {
        toast({ title: "Research stopped", description: err instanceof Error ? err.message : "An error occurred", variant: "destructive" });
        await refresh();
      } finally {
        researchLock.current = false;
        setResearching(false);
        setStopping(false);
      }
    },
    [campaignId, refresh, toast]
  );

  // Auto-research after wizard launch
  useEffect(() => {
    let alive = true;
    (async () => {
      const ps = await refresh();
      if (!alive) return;
      if (autoResearchId === campaignId && ps.length > 0 && ps.some((p) => p.status === "new" || p.status === "researching")) {
        setAutoResearch(null);
        void runResearchLoop(ps);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function researchOne(prospect: ProspectDto) {
    if (researchLock.current) return;
    researchLock.current = true;
    setSingleResearch(prospect);
    setProspects((prev) => prev.map((p) => (p.id === prospect.id ? { ...p, status: "researching" } : p)));
    try {
      await api.researchProspect(prospect.id);
      await refresh();
      toast({ title: `${prospect.name} researched`, description: "Review the sources and email draft in the brief." });
    } catch (err) {
      await refresh();
      toast({ title: "Research failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      researchLock.current = false;
      setSingleResearch(null);
    }
  }

  async function removeProspect(prospect: ProspectDto) {
    try {
      await api.deleteProspect(prospect.id);
      setProspects((prev) => prev.filter((p) => p.id !== prospect.id));
      toast({ title: `${prospect.name} removed`, description: "The lead and its activity were deleted." });
    } catch (err) {
      toast({ title: "Could not remove lead", description: err instanceof Error ? err.message : "", variant: "destructive" });
    }
  }

  async function setStatus(prospect: ProspectDto, status: string) {
    const previous = prospect.status;
    setProspects((prev) => prev.map((p) => (p.id === prospect.id ? { ...p, status } : p)));
    try {
      await api.updateProspect(prospect.id, { status });
    } catch (err) {
      /* Roll the optimistic update back so the UI never lies about server state. */
      setProspects((prev) => prev.map((p) => (p.id === prospect.id ? { ...p, status: previous } : p)));
      toast({ title: "Status change failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    }
  }

  async function updateTracking(prospect: ProspectDto, patch: ProspectPatch) {
    try {
      const { prospect: updated } = await api.updateProspect(prospect.id, patch);
      setProspects((current) => current.map((p) => p.id === updated.id ? updated : p));
    } catch (err) {
      toast({ title: "Could not save prospect", description: err instanceof Error ? err.message : "", variant: "destructive" });
      throw err;
    }
  }

  async function setWatched(prospect: ProspectDto, watched: boolean) {
    const previous = prospect.watchedAt;
    const optimistic = watched ? new Date().toISOString() : null;
    setProspects((prev) => prev.map((p) => (p.id === prospect.id ? { ...p, watchedAt: optimistic } : p)));
    try {
      const { prospect: updated } = await api.updateProspect(prospect.id, { watched });
      setProspects((prev) => prev.map((p) => (p.id === prospect.id ? { ...p, watchedAt: updated.watchedAt } : p)));
      toast({ title: watched ? "Added to watchlist" : "Removed from watchlist", description: prospect.company || prospect.name });
    } catch (err) {
      setProspects((prev) => prev.map((p) => (p.id === prospect.id ? { ...p, watchedAt: previous } : p)));
      toast({ title: "Watchlist update failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    }
  }

  const visible = useMemo(() => {
    let list = [...prospects];
    if (tierFilter !== "all") list = list.filter((p) => p.tier === tierFilter);
    if (statusFilter === "watchlist") list = list.filter((p) => Boolean(p.watchedAt));
    else if (statusFilter !== "all") list = list.filter((p) => p.status === statusFilter);
    if (sortBy === "score") list.sort((a, b) => b.score - a.score);
    if (sortBy === "recent") list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    if (sortBy === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [prospects, tierFilter, statusFilter, sortBy]);

  const drawerProspect = prospects.find((p) => p.id === drawerId) || null;

  async function runAssign() {
    if (!assignee || selected.size === 0) return;
    setBulkBusy(true);
    try {
      const res = await api.assignLeads(campaignId, { prospectIds: Array.from(selected), ownerId: assignee, mode: "manual" });
      const who = res.breakdown[0]?.name || "a teammate";
      toast({ title: `${res.assigned} lead${res.assigned === 1 ? "" : "s"} assigned to ${who}` });
      setSelected(new Set());
      await refresh();
    } catch (err) {
      toast({ title: "Could not assign leads", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBulkBusy(false);
    }
  }

  async function runRoundRobin() {
    setBulkBusy(true);
    try {
      const res = await api.assignLeads(campaignId, { mode: "round-robin" });
      const parts = res.breakdown.map((b) => `${b.name}: ${b.assigned}`).join(", ");
      toast({ title: `${res.assigned} unassigned lead${res.assigned === 1 ? "" : "s"} distributed`, description: parts });
      setSelected(new Set());
      await refresh();
    } catch (err) {
      toast({ title: "Auto-distribute failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBulkBusy(false);
    }
  }

  /* ---------------- bulk selection ---------------- */

  const toggleSelect = useCallback((id: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const allVisibleSelected = visible.length > 0 && visible.every((p) => selected.has(p.id));
  const someVisibleSelected = visible.some((p) => selected.has(p.id));

  const toggleSelectAll = useCallback(() => {
    setSelected((prev) => {
      if (visible.length > 0 && visible.every((p) => prev.has(p.id))) {
        const next = new Set(prev);
        visible.forEach((p) => next.delete(p.id));
        return next;
      }
      const next = new Set(prev);
      visible.forEach((p) => next.add(p.id));
      return next;
    });
  }, [visible]);

  async function runBulk(action: "status" | "delete" | "research", status?: string) {
    if (selected.size === 0 || researchLock.current) return;
    setBulkBusy(true);
    try {
      const res = await api.bulkProspects(campaignId, action, Array.from(selected), status);
      toast({
        title:
          action === "delete"
            ? `${res.affected} leads removed`
            : action === "research"
              ? `${res.affected} leads queued for research`
              : `${res.affected} leads updated`,
        description: action === "delete" ? "The audit log has recorded this action." : undefined,
      });
      setSelected(new Set());
      const updated = await refresh();
      if (action === "research") void runResearchLoop(updated.filter((p) => selected.has(p.id)));
    } catch (err) {
      toast({ title: "Bulk action failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBulkBusy(false);
    }
  }

  async function exportCsv() {
    setExporting(true);
    try {
      await api.exportCampaignCsvServer(campaignId);
      toast({ title: "Export ready", description: "A sanitized CSV download has started. The export was recorded in your audit log." });
    } catch (err) {
      toast({ title: "Export failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setExporting(false);
    }
  }

  const stats = useMemo(() => {
    const hot = prospects.filter((p) => p.tier === "hot").length;
    const warm = prospects.filter((p) => p.tier === "warm").length;
    const cold = prospects.filter((p) => p.tier === "cold").length;
    const researched = prospects.filter((p) => ["researched", "contacted", "qualified"].includes(p.status)).length;
    const avg = prospects.length ? Math.round(prospects.reduce((a, p) => a + p.score, 0) / prospects.length) : 0;
    return { hot, warm, cold, researched, avg, total: prospects.length };
  }, [prospects]);

  const tabCounts = useMemo(() => {
    const list = outreachRows || [];
    return {
      pendingApproval: list.filter((o) => o.status === "pending" || o.status === "approved").length,
      replies: list.filter((o) => Boolean(o.replyText)).length,
      meetings: meetingsCount,
    };
  }, [outreachRows, meetingsCount]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Spinner className="text-gold" />
      </div>
    );
  }
  if (!campaign) {
    return (
      <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-8">
        <EmptyState icon={<AlertCircle className="h-5 w-5" />} title="Campaign not found" description="It may have been deleted." action={<Button variant="outline" className="border-line2" onClick={() => navigate("#/app/campaigns")}>Back to campaigns</Button>} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-8">
      {/* Header */}
      <button
        type="button"
        onClick={() => navigate("#/app/campaigns")}
        className="inline-flex items-center gap-2 text-sm text-inkmuted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
      >
        <ArrowLeft className="h-4 w-4" /> All campaigns
      </button>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{campaign.name}</h1>
            <Badge variant="outline" className={cn("border-goldline bg-goldsoft font-mono text-[10px] uppercase tracking-wider text-gold")}>
              {campaign.status}
            </Badge>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-inkfaint">
            {campaign.sourceMix && <span className="uppercase">sources: {campaign.sourceMix}</span>}
            {campaign.icpJson && (
              <span className="inline-flex items-center gap-1 text-gold">
                <CheckCircle2 className="h-3 w-3" /> ICP analyzed
              </span>
            )}
            <span>{stats.total} leads</span>
          </div>
          {campaign.filters && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="mono-label mr-1 text-[9px]">TARGETING</span>
              {[
                ...campaign.filters.industries,
                ...campaign.filters.seniorities,
                ...campaign.filters.personas,
                ...campaign.filters.geographies,
              ].map((v) => (
                <Badge key={v} variant="outline" className="border-goldline/50 bg-goldsoft/50 text-[10px] font-normal text-gold/90">
                  {v}
                </Badge>
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add leads
          </Button>
          <Button variant="outline" onClick={() => setOneLeadOpen(true)} disabled={researching || Boolean(singleResearch)}>
            <BrainCircuit className="h-4 w-4" /> Research one lead
          </Button>
          {/* Edit the campaign itself: name, brief and targeting */}
          <Button variant="outline" className="border-line2" onClick={() => setEditOpen(true)}>
            <Pencil className="h-4 w-4" /> Edit campaign
          </Button>
          {pending.length > 0 ? (
            <Button variant="outline" className="border-goldline text-gold hover:bg-goldsoft" onClick={() => void runResearchLoop(pending)} disabled={researching || Boolean(singleResearch)}>
              {researching ? <Loader2 className="h-4 w-4 animate-spin" /> : <BrainCircuit className="h-4 w-4" />}
              {researching ? "Researching…" : `Research all (${pending.length})`}
            </Button>
          ) : null}
          <Button variant="outline" className="border-line2" onClick={() => void exportCsv()} disabled={exporting}>
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Export CSV
          </Button>
          {researching && (
            <Button variant="ghost" size="icon" aria-label="Stop research" disabled={stopping} onClick={() => { stopRef.current = true; setStopping(true); }}>
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <WorkflowGuide />
      <p className="mt-3 text-sm text-inkmuted">Add leads first, then choose Research on a person or Research all for pending leads. Each lead researched uses one brief. Open a completed brief to review sources and copy its email draft.</p>
      {(researching || singleResearch) && (
        <div className="mt-5">
          {researching ? <ResearchProgress progress={progress} stopping={stopping} /> : <ResearchProgress name={singleResearch?.name} />}
        </div>
      )}

      {/* Stats */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <MiniStat label="Total leads" value={stats.total} />
        <MiniStat label="Hot" value={stats.hot} accent />
        <MiniStat label="Warm" value={stats.warm} />
        <MiniStat label="Researched" value={stats.researched} />
        <MiniStat label="Avg score" value={stats.avg || "—"} />
      </div>

      {/* Post-research workspace tabs */}
      {campaign.previewEvidenceJson && <CampaignPreviewEvidence value={campaign.previewEvidenceJson} brief={campaign.brief} />}
      <Tabs defaultValue="prospects" className="mt-2">
        <TabsList className="h-auto flex-wrap bg-ink/5">
          <TabsTrigger value="prospects" className="gap-1.5">
            <Users className="h-3.5 w-3.5" /> Prospects
            <span className="font-mono text-[10px] text-inkfaint">{stats.total}</span>
          </TabsTrigger>
          <TabsTrigger value="outreach" className="gap-1.5">
            <Send className="h-3.5 w-3.5" /> Email drafts
            {tabCounts.pendingApproval > 0 && (
              <span className="rounded-full bg-goldsoft px-1.5 font-mono text-[10px] text-gold">{tabCounts.pendingApproval}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="replies" className="gap-1.5">
            <MessageSquare className="h-3.5 w-3.5" /> Replies
            {tabCounts.replies > 0 && (
              <span className="rounded-full bg-goldsoft px-1.5 font-mono text-[10px] text-gold">{tabCounts.replies}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="meetings" className="gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" /> Meetings
            {tabCounts.meetings > 0 && (
              <span className="rounded-full bg-goldsoft px-1.5 font-mono text-[10px] text-gold">{tabCounts.meetings}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="meeting-link" className="gap-1.5">
            <Link2 className="h-3.5 w-3.5" /> Meeting Link
            {bookingCount > 0 && (
              <span className="rounded-full bg-gold px-1.5 font-mono text-[10px] text-[var(--on-gold)]">{bookingCount}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="signals" className="gap-1.5">
            <Radar className="h-3.5 w-3.5" /> Signals
          </TabsTrigger>
        </TabsList>

        <TabsContent value="prospects" className="mt-0">
      {/* Filters */}
      <div className="mt-6 flex flex-wrap items-center gap-2.5">
        {visible.length > 0 && (
          <label className="flex cursor-pointer items-center gap-2 text-xs text-inkmuted">
            <Checkbox
              checked={allVisibleSelected ? true : someVisibleSelected ? "indeterminate" : false}
              onCheckedChange={() => toggleSelectAll()}
              aria-label="Select all visible leads"
              className="border-line2 data-[state=checked]:border-gold data-[state=checked]:bg-gold data-[state=checked]:text-[var(--on-gold)]"
            />
            Select all
          </label>
        )}
        <div className="flex items-center gap-2">
          <Search className="h-3.5 w-3.5 text-inkfaint" />
          <Select value={tierFilter} onValueChange={setTierFilter}>
            <SelectTrigger className="h-8 w-[130px] border-line2 bg-ink/5 text-xs" aria-label="Filter by priority tier">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All priorities</SelectItem>
              <SelectItem value="hot">Hot</SelectItem>
              <SelectItem value="warm">Warm</SelectItem>
              <SelectItem value="cold">Cold</SelectItem>
              <SelectItem value="pending">Unresearched</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-8 w-[140px] border-line2 bg-ink/5 text-xs" aria-label="Filter by status or watchlist">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="watchlist">Watchlist only</SelectItem>
            <SelectItem value="new">New</SelectItem>
            <SelectItem value="researched">Researched</SelectItem>
            <SelectItem value="contacted">Contacted</SelectItem>
            <SelectItem value="qualified">Qualified</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="h-8 w-[150px] border-line2 bg-ink/5 text-xs" aria-label="Sort prospects">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="score">Sort: Priority score</SelectItem>
            <SelectItem value="recent">Sort: Newest</SelectItem>
            <SelectItem value="name">Sort: Name</SelectItem>
          </SelectContent>
        </Select>
        <span className="ml-auto font-mono text-[10px] uppercase tracking-wider text-inkfaint">{visible.length} shown</span>
      </div>

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="sticky top-14 z-30 mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-goldline bg-goldsoft px-4 py-3 backdrop-blur lg:top-0">
          <p className="text-sm font-medium tracking-tight">
            <span className="font-mono text-gold">{selected.size}</span> lead{selected.size === 1 ? "" : "s"} selected
          </p>
          <div className="mx-1 h-5 w-px bg-goldline" aria-hidden />
          <Button size="sm" variant="outline" className="h-8 border-line2 bg-transparent" disabled={bulkBusy} onClick={() => void runBulk("status", "contacted")}>
            <PhoneCall className="h-3.5 w-3.5" /> Mark contacted
          </Button>
          <Button size="sm" variant="outline" className="h-8 border-line2 bg-transparent" disabled={bulkBusy} onClick={() => void runBulk("status", "qualified")}>
            <CheckCircle2 className="h-3.5 w-3.5" /> Mark qualified
          </Button>
          <Button size="sm" variant="outline" className="h-8 border-goldline text-gold hover:bg-gold" disabled={bulkBusy} onClick={() => void runBulk("research")}>
            <BrainCircuit className="h-3.5 w-3.5" /> Re-research
          </Button>
          {user.accountRole !== "MEMBER" && (
            <>
              <div className="mx-1 h-5 w-px bg-goldline" aria-hidden />
              <select
                aria-label="Assign selected leads to"
                className="h-8 rounded-md border border-line bg-popover px-2 text-xs text-ink"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
              >
                <option value="">Assign to…</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name || m.email}{m.accountRole === "MEMBER" ? "" : " (admin)"}</option>)}
              </select>
              <Button size="sm" variant="outline" className="h-8 border-line2 bg-transparent" disabled={bulkBusy || !assignee} onClick={() => void runAssign()}>
                <Users className="h-3.5 w-3.5" /> Assign
              </Button>
              <Button size="sm" variant="outline" className="h-8 border-line2 bg-transparent" disabled={bulkBusy} onClick={() => void runRoundRobin()} title="Distribute every unassigned lead in this campaign across your reps">
                <Users className="h-3.5 w-3.5" /> Auto-distribute
              </Button>
            </>
          )}
          <Button size="sm" variant="outline" className="h-8 border-destructive/40 text-destructive hover:bg-destructive/10" disabled={bulkBusy} onClick={() => void runBulk("delete")}>
            {bulkBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Remove
          </Button>
          <Button size="sm" variant="ghost" className="ml-auto h-8 text-inkmuted" onClick={() => setSelected(new Set())}>
            Clear selection
          </Button>
        </div>
      )}

      {/* Prospect list */}
      <div className="mt-4 space-y-3">
        {visible.length === 0 ? (
          <EmptyState
            icon={<Sparkles className="h-5 w-5" />}
            title={prospects.length === 0 ? "No leads yet" : "No leads match these filters"}
            description={prospects.length === 0 ? "Add leads via AI sourcing, a CSV upload, or Apollo / Lusha." : "Try clearing a filter to see more of your list."}
            action={
              prospects.length === 0 ? (
                <Button onClick={() => setAddOpen(true)}>
                  <Plus className="h-4 w-4" /> Add leads
                </Button>
              ) : undefined
            }
          />
        ) : (
          visible.map((p) => (
            <ProspectRow
              key={p.id}
              prospect={p}
              selected={selected.has(p.id)}
              onToggleSelect={(checked) => toggleSelect(p.id, checked)}
              onOpenBrief={() => setDrawerId(p.id)}
              onResearch={() => void researchOne(p)}
              onRemove={() => void removeProspect(p)}
              onStatus={(s) => void setStatus(p, s)}
              disabled={researching || Boolean(singleResearch)}
              canManage={user.accountRole !== "MEMBER"}
            />
          ))
        )}
      </div>
        </TabsContent>

        <TabsContent value="outreach" className="mt-0">
          <OutreachTab campaignId={campaignId} prospects={prospects} onChanged={refreshCounts} />
        </TabsContent>

        <TabsContent value="replies" className="mt-0">
          <RepliesTab campaignId={campaignId} onChanged={refreshCounts} />
        </TabsContent>

        <TabsContent value="meetings" className="mt-0">
          <MeetingsTab campaignId={campaignId} prospects={prospects} onChanged={refreshCounts} />
        </TabsContent>

        <TabsContent value="meeting-link" className="mt-0">
          <BookingTab campaignId={campaignId} campaignName={campaign.name} navigate={navigate} onChanged={refreshCounts} />
        </TabsContent>

        <TabsContent value="signals" className="mt-0">
          <SignalsPanel campaignId={campaignId} />
        </TabsContent>
      </Tabs>

      {/* Add leads dialog */}
      <AddLeadsDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        campaignId={campaignId}
        user={user}
        navigate={navigate}
        onDone={refresh}
      />
      {oneLeadOpen && (
        <AddLeadsDialog
          open
          onOpenChange={setOneLeadOpen}
          campaignId={campaignId}
          user={user}
          navigate={navigate}
          onDone={refresh}
          onResearchLead={(lead) => {
            setDrawerId(lead.id);
            void researchOne(lead);
          }}
        />
      )}

      {/* Edit campaign dialog (name / brief / targeting) */}
      <CampaignEditDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        campaign={campaign ? { id: campaign.id, name: campaign.name, brief: campaign.brief, filters: campaign.filters, hasIcp: Boolean(campaign.icpJson) } : null}
        onSaved={() => void refresh()}
      />

      {/* Prospect brief drawer */}
      <ProspectDrawer
        prospect={drawerProspect}
        onClose={() => setDrawerId(null)}
        researching={singleResearch?.id === drawerProspect?.id && Boolean(singleResearch)}
        trackingDisabled={researching || Boolean(singleResearch)}
        onResearch={() => drawerProspect && void researchOne(drawerProspect)}
        onOutreachChanged={refreshCounts}
        onPhoneImported={user.hasApollo && user.accountRole !== "MEMBER" ? (phone) => {
          setProspects((current) => current.map((lead) => lead.id === drawerId ? { ...lead, phone } : lead));
        } : undefined}
        onUpdate={async (patch) => { if (drawerProspect) await updateTracking(drawerProspect, patch); }}
        onWatch={(watched) => drawerProspect && void setWatched(drawerProspect, watched)}
      />
    </div>
  );
}

function MiniStat({ label, value, accent }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <div className="glass rounded-xl px-4 py-3">
      <p className="mono-label text-[9px]">{label}</p>
      <p className={cn("mt-1 font-mono text-xl font-medium tabular-nums", accent && Number(value) > 0 && "text-gold")}>{value}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Prospect row                                                        */
/* ------------------------------------------------------------------ */

function ProspectRow({
  prospect,
  selected,
  onToggleSelect,
  onOpenBrief,
  onResearch,
  onRemove,
  onStatus,
  disabled,
  canManage,
}: {
  prospect: ProspectDto;
  selected: boolean;
  onToggleSelect: (checked: boolean) => void;
  onOpenBrief: () => void;
  onResearch: () => void;
  onRemove: () => void;
  onStatus: (status: string) => void;
  disabled: boolean;
  canManage: boolean;
}) {
  return (
    <div className={cn("glass rounded-xl p-4 transition-colors hover:border-line2", selected && "border-goldline bg-goldsoft")}>
      <div className="flex items-start gap-4">
        <Checkbox
          checked={selected}
          onCheckedChange={(v) => onToggleSelect(v === true)}
          aria-label={`Select ${prospect.name} for bulk actions`}
          className="mt-1 border-line2 data-[state=checked]:border-gold data-[state=checked]:bg-gold data-[state=checked]:text-[var(--on-gold)]"
        />
        <ScoreRing score={prospect.score} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenBrief}
              className="font-semibold tracking-tight hover:text-gold focus-visible:outline-2 focus-visible:outline-ring"
            >
              {prospect.name}
            </button>
            <TierBadge tier={prospect.tier} />
            <ScoreChip score={prospect.score} />
            <StatusBadge status={prospect.status} />
            <SourceChip source={prospect.source} />
            {canManage && (
              prospect.ownerName ? (
                <Badge variant="outline" className="gap-1 border-line2 font-mono text-[9.5px] uppercase tracking-wider text-inkmuted">
                  <User className="h-3 w-3" /> {prospect.ownerName}
                </Badge>
              ) : (
                <Badge variant="outline" className="gap-1 border-goldline font-mono text-[9.5px] uppercase tracking-wider text-gold">
                  <User className="h-3 w-3" /> Unassigned
                </Badge>
              )
            )}
            {prospect.lockedByName && (
              <Badge variant="outline" className="gap-1 border-line2 bg-ink/5 font-mono text-[9.5px] uppercase tracking-wider text-inkmuted">
                <Loader2 className="h-3 w-3 animate-spin" /> Being worked by {prospect.lockedByName}
              </Badge>
            )}
          </div>
          <p className="mt-1 truncate text-sm text-inkmuted">
            {[prospect.title, prospect.company].filter(Boolean).join(" · ") || "—"}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-inkfaint">
            {prospect.location && <span>{prospect.location}</span>}
            {prospect.email && (
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <span className="truncate">{prospect.email}</span>
                <PublicEmailChip sourceHost={publicEmailSource(prospect.notes)} />
              </span>
            )}
            {prospect.phone && <span>{prospect.phone}</span>}
            {prospect.companySize && <span>{prospect.companySize} employees</span>}
          </div>
          <PriorityHint brief={prospect.briefJson} />
        </div>
        <div className="flex flex-none items-center gap-1.5">
          {prospect.status === "new" ? (
            <Button size="sm" variant="outline" className="border-goldline text-gold hover:bg-goldsoft" onClick={onResearch} disabled={disabled}>
              <BrainCircuit className="h-3.5 w-3.5" /> Research
            </Button>
          ) : prospect.status === "researching" ? (
            <Button size="sm" variant="outline" className="border-goldline text-gold" disabled>
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Working
            </Button>
          ) : (
            <Button size="sm" variant="outline" className="border-goldline text-gold hover:bg-goldsoft" onClick={onOpenBrief}>
              <FileText className="h-3.5 w-3.5" /> Brief
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-inkfaint" aria-label={`More actions for ${prospect.name}`}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="border-line bg-popover">
              <DropdownMenuItem onClick={() => onStatus("contacted")} className="gap-2 text-inkmuted focus:text-ink">
                <PhoneCall className="h-3.5 w-3.5" /> Mark as contacted
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onStatus("qualified")} className="gap-2 text-inkmuted focus:text-ink">
                <CheckCircle2 className="h-3.5 w-3.5" /> Mark as qualified
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onStatus("new")} className="gap-2 text-inkmuted focus:text-ink">
                <ChevronDown className="h-3.5 w-3.5" /> Reset status
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onRemove} className="gap-2 text-destructive focus:text-destructive">
                <Trash2 className="h-3.5 w-3.5" /> Remove lead
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Add leads dialog                                                    */
/* ------------------------------------------------------------------ */

function AddLeadsDialog({
  open,
  onOpenChange,
  campaignId,
  user,
  navigate,
  onDone,
  onResearchLead,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaignId: string;
  user: UserDto;
  navigate: (hash: string) => void;
  onDone: () => Promise<ProspectDto[]>;
  onResearchLead?: (prospect: ProspectDto) => void;
}) {
  const { toast } = useToast();
  const plan = { aiLeadsPerCampaign: 75, integrations: true };
  const [tab, setTab] = useState<"ai" | "csv" | "integrations" | "manual">(onResearchLead ? "manual" : "ai");
  const [aiCount, setAiCount] = useState(Math.min(10, plan.aiLeadsPerCampaign));
  const [intCount, setIntCount] = useState(10);
  const [apolloHiring, setApolloHiring] = useState(false);
  const [provider, setProvider] = useState<"apollo" | "lusha">("apollo");
  const [busy, setBusy] = useState(false);
  const [importProgress, setImportProgress] = useState("");
  const [parsed, setParsed] = useState<ParsedFile | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [pasteMode, setPasteMode] = useState<"file" | "paste">("file");
  const [pasteText, setPasteText] = useState("");
  const [showAllFields, setShowAllFields] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setParseError(null);
    try {
      const result = await parseLeadFile(file);
      setParsed(result);
    } catch (err) {
      setParsed(null);
      setParseError(err instanceof Error ? err.message : "Could not read the file");
    }
  }

  async function handlePaste() {
    setParseError(null);
    if (pasteText.trim().length < 10) {
      setParseError("Paste at least a header row and one data row.");
      return;
    }
    try {
      const result = await parseLeadText(pasteText);
      setParsed(result);
      setShowAllFields(true);
    } catch (err) {
      setParsed(null);
      setParseError(err instanceof Error ? err.message : "Could not parse the pasted data");
    }
  }

  async function addManually(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    if (!name || busy) return;
    setBusy(true);
    try {
      const result = await api.importRows(campaignId, [{
        name,
        company: String(form.get("company")).trim(),
        website: String(form.get("website") ?? "").trim(),
        email: String(form.get("email")).trim(),
        phone: String(form.get("phone")).trim(),
      }]);
      if (!result.inserted) {
        const teamNote = describeTeamDuplicates(result.teamDuplicates ?? []);
        throw new Error(result.duplicates
          ? (teamNote || "This prospect is already in the team pool. Open the existing lead to run research.")
          : result.errors[0] || (result.truncated ? "This campaign has reached its import limit." : "No prospect was added."));
      }
      const leads = await onDone();
      onOpenChange(false);
      const lead = leads.find(({ id }) => id === result.insertedIds[0]);
      if (onResearchLead && lead) onResearchLead(lead);
      else toast({ title: "Prospect added", description: onResearchLead ? "Open the lead in your campaign to start research." : undefined });
    } catch (err) {
      toast({ title: "Could not add prospect", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  async function runAi() {
    setBusy(true);
    try {
      const res = await api.sourceLeads(campaignId, aiCount);
      await onDone();
      const teamNote = describeTeamDuplicates(res.teamSkipped ?? []);
      toast({ title: `${res.found} AI-sourced leads added`, description: `Choose Research on a lead to create its brief. Discovery alone does not run research.${teamNote ? ` ${teamNote}.` : ""}` });
      onOpenChange(false);
    } catch (err) {
      toast({ title: "AI sourcing failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  async function runImport() {
    if (!parsed?.mapping.name) {
      toast({ title: "Map the name column first", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const rows = rowsToImport(parsed.rows, parsed.mapping as Record<string, string | null>);
      const res = await api.importRows(campaignId, rows, (done, total) => setImportProgress(done + " / " + total));
      await onDone();
      const teamNote = describeTeamDuplicates(res.teamDuplicates ?? []);
      toast({ title: "Import complete", description: `${res.inserted} added, ${res.duplicates} duplicates, ${res.skipped} invalid rows, ${res.truncated} over your plan limit.${teamNote ? ` ${teamNote}.` : ""}` });
      setParsed(null);
      setPasteText("");
      onOpenChange(false);
    } catch (err) {
      toast({ title: "Import failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setImportProgress("");
      setBusy(false);
    }
  }

  async function runSync() {
    setBusy(true);
    try {
      const res = await api.syncIntegration(campaignId, provider, intCount, provider === "apollo" && apolloHiring);
      await onDone();
      const teamNote = describeTeamDuplicates(res.teamSkipped ?? []);
      toast({ title: `${provider === "apollo" ? "Apollo" : "Lusha"} sync complete`, description: `${res.inserted} of ${intCount} requested leads added.${res.warning ? " " + res.warning : ""}${teamNote ? ` ${teamNote}.` : ""}` });
      onOpenChange(false);
    } catch (err) {
      toast({ title: "Sync failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  const countOptions = [5, 10, 15, 25, 50, 75].filter((n) => n <= plan.aiLeadsPerCampaign);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-[640px] flex-col gap-0 overflow-hidden border-line bg-popover p-0 sm:max-w-[640px]">
        <DialogHeader className="shrink-0 border-b border-line px-4 pb-4 pr-12 pt-5 sm:px-6 sm:pr-12">
          <DialogTitle className="tracking-tight">{onResearchLead ? "Research one lead" : "Add leads to this campaign"}</DialogTitle>
          <DialogDescription className="text-inkmuted">
            {onResearchLead ? "Enter a name and company. Meridian adds the lead to this campaign and uses one brief to research them." : "Add leads here, then choose who to research in the campaign. Importing uses no research briefs. Apollo and Lusha access or credits depend on your provider plan."}
          </DialogDescription>
        </DialogHeader>

        {!onResearchLead && <div className="flex shrink-0 flex-wrap gap-1.5 border-b border-line px-4 py-3 sm:px-6">
          {(
            [
              { key: "manual", label: "Manual", icon: <Plus className="h-3.5 w-3.5" /> },
              { key: "ai", label: "AI web", icon: <Flame className="h-3.5 w-3.5" /> },
              { key: "csv", label: "CSV / Excel", icon: <Download className="h-3.5 w-3.5 rotate-180" /> },
              { key: "integrations", label: "Apollo / Lusha", icon: <Sparkles className="h-3.5 w-3.5" /> },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                tab === t.key ? "bg-goldsoft text-gold" : "text-inkmuted hover:bg-ink/5 hover:text-ink"
              )}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>}

        <div className="min-h-0 min-w-0 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
          {tab === "manual" && (
            <form onSubmit={(event) => void addManually(event)} className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-xs">Prospect name <Input name="name" required maxLength={120} /></label>
              <label className="grid gap-1 text-xs">Company name <Input name="company" required={Boolean(onResearchLead)} maxLength={160} /></label>
              {onResearchLead && <label className="grid gap-1 text-xs sm:col-span-2">Company website (optional) <Input name="website" type="url" placeholder="https://example.com" maxLength={200} /></label>}
              <label className="grid gap-1 text-xs">Email <Input name="email" type="email" maxLength={160} /></label>
              <label className="grid gap-1 text-xs">Phone number <Input name="phone" type="tel" maxLength={60} /></label>
              <Button type="submit" className="sm:col-span-2" disabled={busy}>{busy ? "Adding…" : onResearchLead ? "Add and research · 1 brief" : "Add prospect"}</Button>
            </form>
          )}

          {tab === "ai" && (
            <div>
              <p className="text-sm leading-relaxed text-inkmuted">
                The AI searches the live web for companies and decision-makers that match this campaign&apos;s ICP, then adds them to your
                list.
              </p>
              <div className="mt-4 flex items-center gap-3">
                <Label className="text-xs text-inkfaint">How many leads</Label>
                <Select value={String(aiCount)} onValueChange={(v) => setAiCount(Number(v))}>
                  <SelectTrigger className="h-8 w-[110px] border-line2 bg-ink/5">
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
                <span className="font-mono text-[10px] uppercase tracking-wider text-inkfaint">plan limit {plan.aiLeadsPerCampaign}</span>
              </div>
              <Button className="mt-5 w-full" onClick={() => void runAi()} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flame className="h-4 w-4" />}
                {busy ? "Searching the web…" : "Source with AI"}
              </Button>
            </div>
          )}

          {tab === "csv" && (
            <div className="min-w-0">
              <p className="text-sm leading-relaxed text-inkmuted">
                Bring the list you already have — upload a file or paste data straight from a spreadsheet. Meridian maps every column it
                recognizes and checks for duplicates. Review the mapped columns before importing, then choose which leads to research.
              </p>

              {/* Input mode toggle */}
              {!parsed && (
                <div className="mt-4 flex gap-1.5 rounded-lg border border-line2 bg-ink/[0.04] p-1">
                  {(
                    [
                      { key: "file", label: "Upload file", icon: <Download className="h-3.5 w-3.5 rotate-180" /> },
                      { key: "paste", label: "Paste data", icon: <ClipboardPaste className="h-3.5 w-3.5" /> },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => {
                        setPasteMode(m.key);
                        setParseError(null);
                      }}
                      className={cn(
                        "flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                        pasteMode === m.key ? "bg-goldsoft text-gold" : "text-inkmuted hover:text-ink"
                      )}
                      aria-pressed={pasteMode === m.key}
                    >
                      {m.icon} {m.label}
                    </button>
                  ))}
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void handleFile(f);
                }}
                aria-label="Lead list file"
              />

              {!parsed && pasteMode === "file" && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-line2 px-4 py-8 text-sm text-inkmuted transition-colors hover:border-goldline hover:text-gold focus-visible:outline-2 focus-visible:outline-ring"
                >
                  Choose a .csv, .xlsx or .xls file
                </button>
              )}

              {!parsed && pasteMode === "paste" && (
                <div className="mt-4">
                  <Textarea
                    aria-label="Paste lead data"
                    className="min-h-[160px] border-line2 bg-ink/5 font-mono text-xs leading-relaxed"
                    placeholder={"Prospect Name, Company Name, Email, Phone Number, Job Title\nJane Cooper, Acme Inc, jane@example.com, +1 202 555 0100, VP of Sales"}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    maxLength={500000}
                  />
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <p className="text-[11px] text-inkfaint">CSV, TSV or semicolon separated — headers in the first row. Copy a range directly from Excel or Google Sheets.</p>
                    <Button size="sm" onClick={() => void handlePaste()}>
                      <ClipboardPaste className="h-3.5 w-3.5" /> Parse data
                    </Button>
                  </div>
                </div>
              )}

              {parsed && (
                <div className="mt-4 rounded-lg border border-line p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gold">
                      {parsed.rows.length} rows · {parsed.headers.length} columns detected
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="text-inkfaint hover:underline"
                        onClick={() => {
                          setParsed(null);
                          setPasteText("");
                        }}
                      >
                        Start over
                      </button>
                    </div>
                  </div>

                  {/* Preview */}
                  <div className="mt-3 max-h-[150px] w-full min-w-0 overflow-auto rounded-md border border-line">
                    <table className="w-full min-w-[420px] text-left text-[11px]">
                      <thead className="sticky top-0 bg-ink/[0.06]">
                        <tr>
                          {parsed.headers.slice(0, 6).map((h) => (
                            <th key={h} className="whitespace-nowrap px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-wider text-inkfaint">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {parsed.rows.slice(0, 5).map((row, i) => (
                          <tr key={i} className="border-t border-line/60">
                            {parsed.headers.slice(0, 6).map((h) => (
                              <td key={h} className="max-w-[140px] truncate whitespace-nowrap px-2.5 py-1.5 text-inkmuted">
                                {row[h]}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Column mapping — required pair + full optional set */}
                  <div className="mt-3 space-y-2">
                    {(["name", "company", "email", "phone"] as const).map((field) => (
                      <div key={field} className="flex items-center gap-2">
                        <span className="w-32 flex-none text-[11px] text-inkfaint">{CSV_FIELD_LABELS[field]}</span>
                        <Select
                          value={parsed.mapping[field] || ""}
                          onValueChange={(v) => setParsed((prev) => (prev ? { ...prev, mapping: { ...prev.mapping, [field]: v === "skip" ? null : v } } : prev))}
                        >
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
                    <button
                      type="button"
                      onClick={() => setShowAllFields((s) => !s)}
                      className="flex items-center gap-1 text-[11px] text-gold transition-colors hover:text-gold2 focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <ChevronDown className={cn("h-3 w-3 transition-transform", showAllFields && "rotate-180")} />
                      {showAllFields ? "Hide extra columns" : "Map extra columns (title, location, LinkedIn…)"}
                    </button>
                    {showAllFields && (
                      <div className="reveal space-y-2 rounded-md border border-line bg-ink/[0.02] p-2.5">
                        {(
                          ["title", "location", "industry", "companySize", "website", "linkedinUrl"] as const
                        ).map((field) => (
                          <div key={field} className="flex items-center gap-2">
                            <span className="w-32 flex-none text-[11px] text-inkfaint">{CSV_FIELD_LABELS[field]}</span>
                            <Select
                              value={parsed.mapping[field] || "skip"}
                              onValueChange={(v) =>
                                setParsed((prev) =>
                                  prev ? { ...prev, mapping: { ...prev.mapping, [field]: v === "skip" ? null : v } } : prev
                                )
                              }
                            >
                              <SelectTrigger className="h-7 flex-1 border-line2 bg-ink/5 text-xs">
                                <SelectValue placeholder="Map column…" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="skip">Not in file</SelectItem>
                                {parsed.headers.map((h) => (
                                  <SelectItem key={h} value={h}>
                                    {h}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {parsed.mapping[field] && (
                              <Badge variant="outline" className="flex-none border-goldline bg-goldsoft font-mono text-[9px] uppercase tracking-wider text-gold">
                                mapped
                              </Badge>
                            )}
                          </div>
                        ))}
                        <p className="text-[10px] text-inkfaint">
                          Check the mapped name, company and contact details before importing. These details provide context when you run research.
                        </p>
                      </div>
                    )}
                  </div>

                  {!parsed.mapping.name && <p className="mt-2 text-[11px] text-destructive">Map the prospect name column to continue.</p>}
                </div>
              )}
              {parseError && <p className="mt-2 text-xs text-destructive">{parseError}</p>}
            </div>
          )}

          {tab === "integrations" && (
            <div>
              <p className="text-sm leading-relaxed text-inkmuted">
                Sync contacts from your own Apollo or Lusha subscription. Title and region filters follow this campaign&apos;s ICP.
              </p>
              {!plan.integrations ? (
                <div className="mt-4 rounded-lg border border-goldline bg-goldsoft px-3.5 py-3">
                  <p className="text-xs leading-relaxed text-inkmuted">
                    Apollo &amp; Lusha integrations are available on <span className="font-medium text-ink">Pro and Scale</span>.
                    Use AI sourcing or CSV import meanwhile.
                  </p>
                  <Button size="sm" className="mt-3" onClick={() => navigate("#/checkout?plan=pro")}>
                    Upgrade to Pro <ArrowUpRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Select value={provider} onValueChange={(v) => setProvider(v as "apollo" | "lusha")}>
                      <SelectTrigger className="h-8 w-[160px] border-line2 bg-ink/5">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="apollo">Apollo.io {user.hasApollo ? "" : "(no key)"}</SelectItem>
                        <SelectItem value="lusha">Lusha {user.hasLusha ? "" : "(no key)"}</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={String(intCount)} onValueChange={(v) => setIntCount(Number(v))}>
                      <SelectTrigger className="h-8 w-[110px] border-line2 bg-ink/5" aria-label="Number of leads">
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
                  </div>
                  {provider === "apollo" && (
                    <div className="mt-3 space-y-2">
                      <label className="flex items-center gap-2 text-sm">
                        <Checkbox checked={apolloHiring} onCheckedChange={(value) => setApolloHiring(value === true)} />
                        Only companies with recent active job postings
                      </label>
                      <p className="text-xs text-inkmuted">Named imports use Apollo enrichment credits. Open an imported lead’s brief to request a direct phone number separately.</p>
                    </div>
                  )}
                  <Button className="mt-5 w-full" onClick={() => void runSync()} disabled={busy || (provider === "apollo" ? !user.hasApollo : !user.hasLusha)}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    {busy ? "Syncing…" : `Sync from ${provider === "apollo" ? "Apollo" : "Lusha"}`}
                  </Button>
                  {(provider === "apollo" ? !user.hasApollo : !user.hasLusha) && (
                    <p className="mt-2 text-xs text-inkfaint">Connect the {provider === "apollo" ? "Apollo" : "Lusha"} key in Settings → Integrations first.</p>
                  )}
                </>
              )}
            </div>
          )}
        </div>
        {tab === "csv" && parsed && (
          <div className="shrink-0 border-t border-line bg-popover px-4 py-3 sm:px-6">
            <Button className="w-full" onClick={() => void runImport()} disabled={busy || !parsed.mapping.name}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4 rotate-180" />}
              {busy ? "Importing " + importProgress : `Import ${parsed.rows.length} rows`}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CampaignPreviewEvidence({ value, brief }: { value: string; brief: string }) {
  let evidence: { excerpt: string; source: { title: string; url: string } };
  try {
    evidence = JSON.parse(value);
    if (new URL(evidence.source.url).protocol !== "https:") return null;
  } catch {
    return null;
  }
  return (
    <details className="mb-4 rounded-xl border border-line bg-panel p-4">
      <summary className="cursor-pointer text-sm font-medium">Original research brief and source</summary>
      <p className="mt-3 text-sm">{brief}</p>
      <blockquote className="mt-3 border-l-2 border-goldline pl-3 text-sm text-inkmuted"><EvidenceText>{evidence.excerpt}</EvidenceText></blockquote>
      <a className="mt-3 inline-block text-sm text-gold underline" href={evidence.source.url} target="_blank" rel="noreferrer">
        {evidence.source.title || "Open research source"}
      </a>
    </details>
  );
}
