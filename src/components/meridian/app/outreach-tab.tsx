"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Sparkles,
  Loader2,
  ChevronDown,
  Check,
  Send,
  Archive,
  PenLine,
  Clock3,
  Inbox,
  MailWarning,
  Link2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { CopyButton, EmptyState, ScoreChip, Spinner } from "@/components/meridian/app/ui-bits";
import { api, type OutreachDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

const STATUS_PILL: Record<string, { label: string; cls: string }> = {
  pending: { label: "Pending", cls: "border-[color:var(--amber)]/40 bg-[color:var(--amber)]/10 text-[color:var(--amber)]" },
  approved: { label: "Approved", cls: "border-line2 bg-ink/5 text-ink" },
  sending: { label: "Submitting to Outlook", cls: "border-line2 text-inkmuted" },
  send_unknown: { label: "Check Outlook Sent Items", cls: "border-line2 text-inkmuted" },
  sent: { label: "Sent", cls: "border-goldline bg-goldsoft text-gold" },
  replied: { label: "Replied", cls: "border-goldline bg-goldsoft text-gold" },
  meeting: { label: "Meeting", cls: "border-gold bg-gold text-[var(--on-gold)]" },
  nurture: { label: "Nurture", cls: "border-line2 bg-ink/5 text-inkmuted" },
  archived: { label: "Archived", cls: "border-line bg-ink/5 text-inkfaint" },
};

function StatusPill({ status }: { status: string }) {
  const s = STATUS_PILL[status] || STATUS_PILL.pending;
  return (
    <Badge variant="outline" className={cn("flex-none font-mono text-[10px] uppercase tracking-wider", s.cls)}>
      {s.label}
    </Badge>
  );
}

export default function OutreachTab({ campaignId, onChanged }: { campaignId: string; onChanged?: () => void }) {
  const { toast } = useToast();
  const [outreach, setOutreach] = useState<OutreachDto[] | null>(null);
  const [mailbox, setMailbox] = useState<string | null>(null);
  const [review, setReview] = useState<{ row: OutreachDto; test: boolean } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [busyRow, setBusyRow] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.listOutreach(campaignId);
      setOutreach(res.outreach);
    } catch {
      setOutreach([]);
    }
  }, [campaignId]);

  useEffect(() => {
    void load();
    let active = true;
    api.outlookMailbox().then(({ email }) => { if (active) setMailbox(email); }).catch(() => undefined);
    return () => { active = false; };
  }, [load]);

  const counts = useMemo(() => {
    const list = outreach || [];
    return {
      pending: list.filter((o) => o.status === "pending").length,
      approved: list.filter((o) => o.status === "approved").length,
      sent: list.filter((o) => o.status === "sent").length,
      replied: list.filter((o) => o.status === "replied").length,
      archived: list.filter((o) => o.status === "archived").length,
      total: list.length,
    };
  }, [outreach]);

  async function generate() {
    setGenerating(true);
    try {
      const res = await api.generateOutreach(campaignId);
      await load();
      onChanged?.();
      toast({ title: `${res.created} draft${res.created === 1 ? "" : "s"} generated`, description: "Review the drafts below before sending." });
    } catch (err) {
      toast({ title: "Draft generation failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  }

  async function sendReviewed() {
    if (!review || !mailbox || busyRow) return;
    const { row, test } = review;
    const to = test ? mailbox : row.prospect.email;
    if (!to) return;
    setBusyRow(row.id);
    try {
      await api.sendOutlook(row.id, { test, from: mailbox, to, updatedAt: row.updatedAt });
      toast({ title: "Submitted to Outlook", description: test ? "Check your inbox and Outlook Sent Items." : "Outlook accepted the message for processing." });
      setReview(null);
      onChanged?.();
    } catch (err) {
      toast({ title: "Could not confirm send", description: err instanceof Error ? err.message : "Check Outlook Sent Items before retrying.", variant: "destructive" });
      setReview(null);
    } finally {
      await load();
      setBusyRow(null);
    }
  }

  function toggleEdit(row: OutreachDto) {
    if (expandedId === row.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(row.id);
    setEditSubject(row.subject);
    setEditBody(row.body);
  }

  async function saveEdit(row: OutreachDto) {
    setSavingEdit(true);
    try {
      await api.patchOutreach(row.id, "edit", { subject: editSubject, body: editBody });
      await load();
      onChanged?.();
      setExpandedId(null);
      toast({ title: "Draft updated" });
    } catch (err) {
      toast({ title: "Could not save draft", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setSavingEdit(false);
    }
  }

  async function act(row: OutreachDto, action: "approve" | "nurture" | "archive") {
    setBusyRow(row.id);
    try {
      await api.patchOutreach(row.id, action);
      await load();
      onChanged?.();
      if (action === "approve") toast({ title: "Approved", description: "Ready for review and sending from Outlook." });
    } catch (err) {
      toast({ title: "Action failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBusyRow(null);
    }
  }

  const visible = (outreach || []).filter((o) => o.status !== "archived");
  const archived = (outreach || []).filter((o) => o.status === "archived");
  const bookingLink = typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}#/book/${campaignId}` : "";

  async function copyBookingLink() {
    try {
      await navigator.clipboard.writeText(bookingLink);
      toast({ title: "Booking link copied", description: "Paste it into any email so prospects can self-serve a meeting slot." });
    } catch {
      toast({ title: "Copy failed", description: "Copy the link from the Meeting Link tab instead.", variant: "destructive" });
    }
  }

  if (outreach === null) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner className="text-gold" />
      </div>
    );
  }

  return (
    <div className="workspace-enter mt-6" aria-busy={generating}>
      {/* Top bar */}
      <div className="workspace-banner flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-4">
        <div className="min-w-0">
          <h2 className="font-semibold tracking-tight">Email drafts</h2>
          <p className="mt-0.5 text-xs text-inkmuted">
            {counts.total === 0
              ? "No sequences yet — generate intent-based drafts from your researched leads."
              : `${counts.pending} pending approval · ${counts.approved} approved · ${counts.sent} sent${counts.replied ? ` · ${counts.replied} replied` : ""}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="hidden border-line font-mono text-[9px] uppercase tracking-widest text-inkfaint sm:inline-flex">
            {mailbox ? `Sending from ${mailbox}` : "Connect Outlook in Integrations to send"}
          </Badge>
          <Button variant="outline" className="border-goldline text-gold hover:bg-goldsoft" onClick={() => void copyBookingLink()} aria-label="Copy booking link">
            <Link2 className="h-4 w-4" /> Booking link
          </Button>
          <Button onClick={() => void generate()} disabled={generating}>
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {generating ? "Drafting…" : "Generate drafts"}
          </Button>
        </div>
      </div>

      {generating && <div role="status" className="mt-3 rounded-lg border border-goldline bg-goldsoft p-3 text-sm">
        Preparing drafts from prospect research…
        <div className="workspace-scan mt-2" aria-hidden="true" />
      </div>}

      {/* Rows */}
      <div className="mt-4 space-y-3">
        {visible.length === 0 ? (
          <EmptyState
            icon={<Inbox className="h-5 w-5" />}
            title="No outreach yet"
            description="Intent-based drafts — a different angle for every lead. Meridian writes each email from that lead's own research brief and triggers, so no two drafts repeat. Approve a draft to send it from your connected Outlook mailbox."
            action={
              <Button onClick={() => void generate()} disabled={generating}>
                {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Generate drafts
              </Button>
            }
          />
        ) : (
          visible.map((row) => {
            const editable = row.status === "pending" || row.status === "approved";
            return (
              <div key={row.id} className={cn("workspace-enter glass rounded-xl p-4 transition-colors hover:border-line2", expandedId === row.id && "border-line2")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold tracking-tight">{row.prospect.name}</span>
                      <ScoreChip score={row.prospect.score} />
                      <StatusPill status={row.status} />
                      <Badge variant="outline" className="border-line font-mono text-[10px] uppercase tracking-wider text-inkfaint">
                        <Clock3 className="h-3 w-3" /> step {row.sequenceStep}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate text-sm text-inkmuted">{row.prospect.title ? `${row.prospect.title} · ` : ""}{row.prospect.company || "—"}</p>
                    <p className="mt-2 truncate text-sm">
                      <span className="font-medium text-ink">{row.subject}</span>
                      {expandedId !== row.id && <span className="text-inkfaint"> — {row.body.split("\n")[0]}</span>}
                    </p>
                    {row.sentAt && (
                      <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-inkfaint">
                        sent {new Date(row.sentAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                        {row.replyText ? " · reply received" : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-none flex-wrap items-center gap-1.5">
                    {editable && (
                      <Button size="sm" variant="ghost" className="h-8 text-inkmuted" onClick={() => toggleEdit(row)}>
                        <PenLine className="h-3.5 w-3.5" /> Edit
                      </Button>
                    )}
                    {row.status === "pending" && (
                      <Button size="sm" variant="outline" className="h-8 border-goldline text-gold hover:bg-goldsoft" disabled={busyRow === row.id} onClick={() => void act(row, "approve")}>
                        {busyRow === row.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Approve
                      </Button>
                    )}
                    {editable && mailbox && (
                      <Button size="sm" variant="outline" disabled={Boolean(busyRow)} onClick={() => setReview({ row, test: true })}>Send test to myself</Button>
                    )}
                    {row.status === "approved" && row.prospect.email && mailbox && (
                      <Button size="sm" disabled={Boolean(busyRow)} onClick={() => setReview({ row, test: false })}><Send className="h-3.5 w-3.5" /> Review and send</Button>
                    )}
                    {row.status === "replied" && (
                      <Badge variant="outline" className="border-goldline bg-goldsoft font-mono text-[9px] uppercase tracking-wider text-gold">
                        <MailWarning className="h-3 w-3" /> handle in Replies
                      </Badge>
                    )}
                    {!["meeting", "archived"].includes(row.status) && (
                      <Button size="sm" variant="ghost" className="h-8 text-inkfaint" disabled={busyRow === row.id} onClick={() => void act(row, "archive")}>
                        <Archive className="h-3.5 w-3.5" />
                        <span className="sr-only">Archive outreach</span>
                      </Button>
                    )}
                    <button
                      type="button"
                      aria-expanded={expandedId === row.id}
                      aria-controls={expandedId === row.id ? "outreach-editor-" + row.id : undefined}
                      aria-label={expandedId === row.id ? "Collapse email" : "Expand email"}
                      onClick={() => toggleEdit(row)}
                      className="rounded-md p-1.5 text-inkfaint transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <ChevronDown className={cn("h-4 w-4 transition-transform", expandedId === row.id && "rotate-180")} />
                    </button>
                  </div>
                </div>

                {/* Expanded editor / preview */}
                {expandedId === row.id && (
                  <div id={"outreach-editor-" + row.id} className="outreach-editor workspace-enter mt-4 border border-line">
                    {editable ? (
                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <Label htmlFor={`subj-${row.id}`} className="text-xs text-inkfaint">
                            Subject
                          </Label>
                          <Input id={`subj-${row.id}`} className="border-line2 bg-ink/5" value={editSubject} onChange={(e) => setEditSubject(e.target.value)} maxLength={200} />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor={`body-${row.id}`} className="text-xs text-inkfaint">
                            Body
                          </Label>
                          <Textarea id={`body-${row.id}`} className="min-h-[160px] border-line2 bg-ink/5 text-sm leading-relaxed" value={editBody} onChange={(e) => setEditBody(e.target.value)} maxLength={8000} />
                        </div>
                        <div className="flex items-center gap-2">
                          <Button size="sm" disabled={savingEdit || !editSubject.trim() || !editBody.trim()} onClick={() => void saveEdit(row)}>
                            {savingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save changes
                          </Button>
                          <Button size="sm" variant="ghost" className="text-inkmuted" onClick={() => setExpandedId(null)}>
                            Cancel
                          </Button>
                          <CopyButton label="email draft" text={"Subject: " + editSubject + "\n\n" + editBody} />
                          <span className="ml-auto font-mono text-[10px] uppercase tracking-wider text-inkfaint">{editBody.split(/\s+/).filter(Boolean).length} words</span>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-line bg-ink/[0.03] p-4">
                        <p className="text-sm font-medium text-ink">{row.subject}</p>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-inkmuted">{row.body}</p>
                        {row.replyText && (
                          <div className="mt-3 border-l-2 border-goldline pl-3">
                            <p className="font-mono text-[9px] uppercase tracking-wider text-gold">REPLY</p>
                            <p className="mt-1 text-sm italic text-inkmuted">&ldquo;{row.replyText}&rdquo;</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Archived */}
      {archived.length > 0 && (
        <div className="mt-6">
          <p className="mono-label text-[9px]">ARCHIVED ({archived.length})</p>
          <div className="mt-2 space-y-2">
            {archived.map((row) => (
              <div key={row.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-ink/[0.02] px-4 py-2.5">
                <p className="truncate text-sm text-inkfaint">
                  <span className="text-inkmuted">{row.prospect.name}</span> — {row.subject}
                </p>
                <Button size="sm" variant="ghost" className="h-7 text-[11px] text-inkfaint" disabled={busyRow === row.id} onClick={() => void act(row, "nurture")}>
                  Restore to nurture
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
      <Dialog open={Boolean(review)} onOpenChange={(open) => { if (!open && !busyRow) setReview(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{review?.test ? "Send a test email to yourself" : "Review Outlook email"}</DialogTitle>
            <DialogDescription>{review?.test ? "This sends a copy to your connected mailbox and keeps the campaign draft available." : "Confirm the sender, recipient, and saved draft before sending."}</DialogDescription>
          </DialogHeader>
          {review && (
            <div className="space-y-3 text-sm">
              <p className="break-all">From: {mailbox}</p>
              <p className="break-all">To: {review.test ? mailbox : review.row.prospect.email}</p>
              <p className="break-words font-medium">{review.test ? "[Meridian test] " : ""}{review.row.subject}</p>
              <p className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line p-3">{review.row.body}</p>
              <Button disabled={Boolean(busyRow)} onClick={() => void sendReviewed()}>{busyRow ? "Submitting…" : review.test ? "Send test email" : "Send with Outlook"}</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
