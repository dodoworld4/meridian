"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  BrainCircuit,
  Copy,
  Layers,
  Lightbulb,
  Loader2,
  Mail,
  MessageSquareQuote,
  MoreHorizontal,
  PenLine,
  Plus,
  RotateCcw,
  Trash2,
  Video,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { EmptyState, Spinner } from "@/components/meridian/app/ui-bits";
import { api, type MemoryEntryDto, type MemoryInboxDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

/* ---------------- kind + source metadata ---------------- */

const KIND_META: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
  objection: {
    label: "Objection",
    cls: "border-[color:var(--amber)]/40 bg-[color:var(--amber)]/10 text-[color:var(--amber)]",
    icon: <MessageSquareQuote className="h-3 w-3" />,
  },
  opener: { label: "Opener", cls: "border-goldline bg-goldsoft text-gold", icon: <Zap className="h-3 w-3" /> },
  pattern: { label: "Pattern", cls: "border-line2 bg-ink/5 text-inkmuted", icon: <Layers className="h-3 w-3" /> },
  insight: {
    label: "Insight",
    cls: "border-[color:var(--gold2)]/40 bg-[color:var(--gold2)]/10 text-[color:var(--gold2)]",
    icon: <Lightbulb className="h-3 w-3" />,
  },
};

const SOURCE_META: Record<string, { label: string; icon: React.ReactNode }> = {
  meeting: { label: "Meeting", icon: <Video className="h-3 w-3" /> },
  reply: { label: "Reply", icon: <Mail className="h-3 w-3" /> },
  manual: { label: "Manual", icon: <PenLine className="h-3 w-3" /> },
};

function KindBadge({ kind }: { kind: string }) {
  const meta = KIND_META[kind] || KIND_META.pattern;
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-mono text-[10px] uppercase tracking-wider", meta.cls)}>
      {meta.icon}
      {meta.label}
    </Badge>
  );
}

function SourceChip({ source }: { source: string }) {
  const meta = SOURCE_META[source] || SOURCE_META.manual;
  return (
    <Badge variant="outline" className="gap-1.5 border-line bg-transparent font-mono text-[10px] uppercase tracking-wider text-inkfaint">
      {meta.icon}
      {meta.label}
    </Badge>
  );
}

/* ---------------- filters ---------------- */

type MemoryFilter = "all" | "objection" | "opener" | "pattern" | "insight" | "archived";

const FILTERS: { key: MemoryFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "objection", label: "Objections" },
  { key: "opener", label: "Openers" },
  { key: "pattern", label: "Patterns" },
  { key: "insight", label: "Insights" },
  { key: "archived", label: "Archived" },
];

/* ---------------- misc helpers ---------------- */

function relTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/* ---------------- view ---------------- */

export default function MemoryView() {
  const { toast } = useToast();
  const [inbox, setInbox] = useState<MemoryInboxDto | null>(null);
  const [filter, setFilter] = useState<MemoryFilter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [newKind, setNewKind] = useState("insight");
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.listMemory();
      setInbox(res);
    } catch {
      setInbox({
        entries: [],
        counts: { total: 0, objection: 0, opener: 0, pattern: 0, insight: 0, archived: 0 },
      });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    if (!inbox) return [];
    if (filter === "all") return inbox.entries.filter((e) => !e.archived);
    if (filter === "archived") return inbox.entries.filter((e) => e.archived);
    return inbox.entries.filter((e) => !e.archived && e.kind === filter);
  }, [inbox, filter]);

  async function runExtract() {
    setExtracting(true);
    try {
      const res = await api.extractMemory();
      await load();
      if (res.created === 0) {
        toast({ title: "Extraction complete", description: "Nothing new — replies and meetings are already captured." });
      } else {
        toast({ title: `${res.created} new learnings captured`, description: "Sales Memory is up to date." });
      }
    } catch (err) {
      toast({ title: "Extraction failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setExtracting(false);
    }
  }

  async function submitCreate() {
    const title = newTitle.trim();
    const body = newBody.trim();
    if (!title || !body) {
      toast({ title: "Title and body are both required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const res = await api.createMemory(newKind, title, body);
      setDialogOpen(false);
      setNewTitle("");
      setNewBody("");
      await load();
      toast({ title: "Learning saved", description: `"${res.entry.title.slice(0, 70)}" added to Sales Memory.` });
    } catch (err) {
      toast({ title: "Could not save learning", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function copyEntry(entry: MemoryEntryDto) {
    setBusyId(entry.id);
    try {
      await navigator.clipboard.writeText(`${entry.title}\n\n${entry.body}`);
      await api.patchMemory(entry.id, { used: true });
      await load();
      toast({ title: "Learning copied", description: "Usage tracked — paste it straight into your next draft." });
    } catch (err) {
      toast({ title: "Could not copy learning", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  }

  async function setArchived(entry: MemoryEntryDto, archived: boolean) {
    setBusyId(entry.id);
    try {
      await api.patchMemory(entry.id, { archived });
      await load();
      toast({ title: archived ? "Learning archived" : "Learning restored", description: entry.title.slice(0, 70) });
    } catch (err) {
      toast({ title: "Could not update learning", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  }

  async function removeEntry(entry: MemoryEntryDto) {
    setBusyId(entry.id);
    try {
      await api.deleteMemory(entry.id);
      setArmedDeleteId(null);
      await load();
      toast({ title: "Learning deleted", description: entry.title.slice(0, 70) });
    } catch (err) {
      toast({ title: "Could not delete learning", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  }

  function toggleExpanded(id: string) {
    setExpandedId((current) => (current === id ? null : id));
  }

  if (inbox === null) {
    return (
      <div className="flex items-center justify-center py-32">
        <Spinner className="text-gold" />
      </div>
    );
  }

  const chips: { label: string; value: number; accent?: boolean }[] = [
    { label: "TOTAL LEARNINGS", value: inbox.counts.total, accent: true },
    { label: "OBJECTIONS", value: inbox.counts.objection },
    { label: "OPENERS", value: inbox.counts.opener },
    { label: "PATTERNS", value: inbox.counts.pattern },
    { label: "INSIGHTS", value: inbox.counts.insight },
  ];

  return (
    <div className="desk-page">
      <div className="desk-page-header">
        <div>
          <p className="mono-label">Compounding knowledge</p>
          <h1 className="mt-1 text-[24px] font-bold tracking-[-0.025em] text-ink">Sales Memory</h1>
          <p className="mt-1 max-w-2xl text-sm text-inkmuted">
            Every reply and meeting makes the next outreach smarter — learnings surface automatically and compound across campaigns.
          </p>
        </div>
      </div>

      {/* Stat chips */}
      <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {chips.map((chip) => (
          <div key={chip.label} className="glass rounded-xl p-4">
            <p className="mono-label text-[9px]">{chip.label}</p>
            <p className={cn("mt-1.5 font-mono text-xl font-medium tabular-nums", chip.accent && "text-gold")}>{chip.value}</p>
          </div>
        ))}
      </div>

      {/* Action bar */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Button onClick={() => void runExtract()} disabled={extracting} className="bg-gold text-[var(--on-gold)] hover:bg-gold2">
          {extracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <BrainCircuit className="h-4 w-4" />}
          Extract from replies &amp; meetings
        </Button>
        <Button variant="outline" className="border-line2 text-inkmuted hover:bg-ink/5 hover:text-ink" onClick={() => setDialogOpen(true)}>
          <Plus className="h-4 w-4" /> Add learning
        </Button>
      </div>

      {/* Kind filter tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter learnings by kind">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
              filter === f.key ? "border-goldline bg-goldsoft text-gold" : "border-line text-inkmuted hover:border-line2 hover:text-ink"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Entries */}
      <div className="mt-6 max-h-[560px] space-y-3 overflow-y-auto pr-1">
        {visible.length === 0 ? (
          inbox.entries.length === 0 ? (
            <EmptyState
              icon={<BrainCircuit className="h-5 w-5" />}
              title="No learnings yet"
              description="Run an extraction to mine objections, pain points and winning openers from your meetings and prospect replies — or add the first one manually."
            />
          ) : (
            <EmptyState
              icon={<Archive className="h-5 w-5" />}
              title={filter === "archived" ? "Nothing archived" : "No entries in this view"}
              description={
                filter === "archived"
                  ? "Archived learnings stay out of the active library but are never lost — restore one anytime."
                  : "Adjust the filters above, or run another extraction to capture fresh learnings."
              }
            />
          )
        ) : (
          visible.map((entry) => {
            const expanded = expandedId === entry.id;
            return (
              <div
                key={entry.id}
                className={cn("glass rounded-xl p-4 transition-colors hover:border-line2", entry.archived && "opacity-70")}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <KindBadge kind={entry.kind} />
                      <SourceChip source={entry.source} />
                      {entry.archived && (
                        <Badge variant="outline" className="border-line bg-ink/5 font-mono text-[10px] uppercase tracking-wider text-inkfaint">
                          Archived
                        </Badge>
                      )}
                    </div>
                    <p className="mt-2 font-semibold tracking-tight">{entry.title}</p>
                    <p
                      role="button"
                      tabIndex={0}
                      aria-expanded={expanded}
                      aria-label={expanded ? "Collapse learning details" : "Expand learning details"}
                      onClick={() => toggleExpanded(entry.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggleExpanded(entry.id);
                        }
                      }}
                      className={cn(
                        "mt-1.5 cursor-pointer text-sm leading-relaxed text-inkmuted transition-colors hover:text-ink",
                        !expanded && "line-clamp-3"
                      )}
                    >
                      {entry.body}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                      <div className="flex min-w-[180px] flex-1 items-center gap-2.5" aria-label={`Confidence ${entry.confidence} percent`}>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              entry.confidence >= 80 ? "bg-gold" : entry.confidence >= 65 ? "bg-[color:var(--amber)]" : "bg-ink/30"
                            )}
                            style={{ width: `${Math.min(Math.max(entry.confidence, 0), 100)}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] tabular-nums text-inkfaint">{entry.confidence}% confidence</span>
                      </div>
                      <span className="font-mono text-[10px] tabular-nums text-inkfaint">used {entry.timesUsed}×</span>
                      <span className="font-mono text-[10px] text-inkfaint">{relTime(entry.createdAt)}</span>
                    </div>
                  </div>
                  <div className="flex flex-none items-center gap-1.5">
                    <DropdownMenu onOpenChange={(open) => { if (!open) setArmedDeleteId(null); }}>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-inkfaint" aria-label={`More actions for ${entry.title.slice(0, 40)}`}>
                          {busyId === entry.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="border-line bg-popover">
                        <DropdownMenuItem onClick={() => void copyEntry(entry)} className="gap-2 text-inkmuted focus:text-ink">
                          <Copy className="h-3.5 w-3.5" /> Copy text
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => void setArchived(entry, !entry.archived)} className="gap-2 text-inkmuted focus:text-ink">
                          {entry.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                          {entry.archived ? "Unarchive" : "Archive"}
                        </DropdownMenuItem>
                        {armedDeleteId === entry.id ? (
                          <DropdownMenuItem variant="destructive" onClick={() => void removeEntry(entry)} className="gap-2">
                            <Trash2 className="h-3.5 w-3.5" /> Confirm delete
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={(e) => {
                              e.preventDefault();
                              setArmedDeleteId(entry.id);
                            }}
                            className="gap-2"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add learning dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-[560px] border-line bg-popover p-0">
          <DialogHeader className="border-b border-line px-6 pb-4 pt-5">
            <DialogTitle className="tracking-tight">Add a learning</DialogTitle>
            <DialogDescription className="text-inkmuted">
              Capture a durable insight the whole team can reuse — openers, objections, patterns or insights.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 px-6 py-5">
            <div className="space-y-1.5">
              <Label htmlFor="memory-kind" className="text-xs text-inkfaint">
                Kind
              </Label>
              <Select value={newKind} onValueChange={setNewKind}>
                <SelectTrigger id="memory-kind" className="border-line2 bg-ink/5" aria-label="Learning kind">
                  <SelectValue placeholder="Pick a kind" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="objection">Objection</SelectItem>
                  <SelectItem value="opener">Opener</SelectItem>
                  <SelectItem value="pattern">Pattern</SelectItem>
                  <SelectItem value="insight">Insight</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="memory-title" className="text-xs text-inkfaint">
                Title
              </Label>
              <Input
                id="memory-title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                maxLength={140}
                placeholder={'e.g. "We already have a research tool"'}
                className="border-line2 bg-ink/5"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="memory-body" className="text-xs text-inkfaint">
                Body
              </Label>
              <Textarea
                id="memory-body"
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                maxLength={1200}
                placeholder="When this comes up, respond with…"
                className="min-h-[120px] border-line2 bg-ink/5 text-sm leading-relaxed"
              />
              <p className="text-right font-mono text-[10px] text-inkfaint">{newBody.length}/1200</p>
            </div>
          </div>
          <DialogFooter className="gap-2 border-t border-line px-6 py-4">
            <Button variant="ghost" onClick={() => setDialogOpen(false)} className="text-inkmuted hover:text-ink">
              Cancel
            </Button>
            <Button
              onClick={() => void submitCreate()}
              disabled={saving || !newTitle.trim() || !newBody.trim()}
              className="bg-gold text-[var(--on-gold)] hover:bg-gold2"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Save learning
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
