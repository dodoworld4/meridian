"use client";

import { useEffect, useRef, useState } from "react";
import { BrainCircuit, Check, Loader2, Pencil, Save, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FilterMultiSelect } from "@/components/meridian/app/filter-multi-select";
import { useToast } from "@/hooks/use-toast";
import { api, type CampaignDto } from "@/lib/client-api";
import {
  EMPTY_FILTERS,
  FILTER_GEOGRAPHIES,
  FILTER_INDUSTRIES,
  FILTER_PERSONAS,
  FILTER_SENIORITIES,
  countFilters,
  hasAnyFilter,
  type CampaignFilters,
} from "@/lib/filters";
import { Building2, Briefcase, MapPin, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export interface EditableCampaign {
  id: string;
  name: string;
  brief: string;
  filters: CampaignFilters | null;
  hasIcp?: boolean;
}

/** The stored brief composes notes + a "Targeting filters selected in Meridian:" block — split it off. */
export function extractNotesFromBrief(brief: string): string {
  return brief.split(/\nTargeting filters selected in Meridian:/)[0].trim();
}

/**
 * Edit an existing campaign: name, plain-language brief and targeting filters.
 * Saving PATCHes /api/campaigns/[id]; when targeting changes the server clears
 * the stored ICP analysis, so the dialog offers to re-run AI understanding.
 */
export default function CampaignEditDialog({
  campaign,
  open,
  onOpenChange,
  onSaved,
}: {
  campaign: EditableCampaign | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (campaign: CampaignDto) => void | Promise<void>;
}) {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [filters, setFilters] = useState<CampaignFilters>(EMPTY_FILTERS);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* Prefill only when the dialog transitions to open. The `campaign` prop object
     is recreated by the parent on every refresh — depending on it directly would
     wipe in-progress edits each time the parent re-renders (e.g. the research
     loop refreshing leads under the dialog). */
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current && campaign) {
      setName(campaign.name);
      setNotes(extractNotesFromBrief(campaign.brief));
      setFilters(campaign.filters ? { ...EMPTY_FILTERS, ...campaign.filters } : { ...EMPTY_FILTERS });
      setSavedId(null);
      setReanalyzing(false);
      setError(null);
    }
    wasOpen.current = open;
  }, [open, campaign]);

  const targetingChanged =
    Boolean(campaign) &&
    (name.trim() !== (campaign?.name ?? "") ||
      notes !== extractNotesFromBrief(campaign?.brief ?? "") ||
      JSON.stringify(filters) !== JSON.stringify(campaign?.filters ?? EMPTY_FILTERS));

  async function save(closeAfter: boolean) {
    if (!campaign) return;
    setError(null);
    if (!name.trim()) {
      setError("Campaign name cannot be empty.");
      return;
    }
    setSaving(true);
    try {
      const { campaign: updated } = await api.updateCampaign(campaign.id, {
        name: name.trim(),
        brief: notes,
        filters,
      });
      setSavedId(updated.id);
      await onSaved(updated);
      toast({
        title: "Campaign updated",
        description: hasAnyFilter(filters) || notes.trim()
          ? "Targeting changed — the ICP analysis was cleared so it can be rebuilt from the new brief."
          : "Your changes are saved.",
      });
      if (closeAfter) onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update campaign");
    } finally {
      setSaving(false);
    }
  }

  /** Let the AI re-derive targeting from the edited brief (same flow as the wizard). */
  async function aiRefill() {
    if (notes.trim().length < 10) return;
    setParsing(true);
    setError(null);
    try {
      const res = await api.parseBrief(notes);
      setFilters((f) => ({
        industries: [...new Set([...f.industries, ...res.filters.industries])],
        seniorities: [...new Set([...f.seniorities, ...res.filters.seniorities])],
        personas: [...new Set([...f.personas, ...res.filters.personas])],
        geographies: [...new Set([...f.geographies, ...res.filters.geographies])],
      }));
      toast({ title: "AI updated your targeting", description: "Check the filters below and adjust anything that looks off." });
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI could not read that");
    } finally {
      setParsing(false);
    }
  }

  async function reanalyze() {
    if (!campaign) return;
    setReanalyzing(true);
    try {
      const { campaign: updated, icp } = await api.analyzeCampaign(campaign.id);
      await onSaved(updated);
      toast({ title: "AI understanding refreshed", description: `Market: ${icp.marketSummary.slice(0, 120)}` });
      onOpenChange(false);
    } catch (err) {
      toast({ title: "Re-analysis failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setReanalyzing(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && !reanalyzing && onOpenChange(o)}>
      <DialogContent className="max-h-[90vh] max-w-[640px] overflow-y-auto border-line bg-popover p-0">
        <DialogHeader className="border-b border-line px-6 pb-4 pt-5">
          <DialogTitle className="flex items-center gap-2 tracking-tight">
            <Pencil className="h-4 w-4 text-gold" /> Edit campaign
          </DialogTitle>
          <DialogDescription className="text-inkmuted">
            Update the name, brief or targeting. If targeting changes, the ICP analysis is cleared and can be re-run in one click.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 px-6 py-5">
          {error && (
            <div role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <X className="h-4 w-4 flex-none" /> {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="edit-camp-name">Campaign name</Label>
            <Input
              id="edit-camp-name"
              className="border-line2 bg-ink/5"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
            />
          </div>

          <div className="rounded-lg border border-goldline/60 bg-goldsoft/30 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="edit-camp-notes" className="flex items-center gap-2 text-sm">
                <Sparkles className="h-3.5 w-3.5 flex-none text-gold" /> Business brief
                <span className="text-xs font-normal text-inkfaint">plain words — the AI understands</span>
              </Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 flex-none border-goldline text-gold hover:bg-goldsoft"
                onClick={() => void aiRefill()}
                disabled={parsing || notes.trim().length < 10}
              >
                {parsing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                {parsing ? "Reading…" : "Update targeting from brief"}
              </Button>
            </div>
            <Textarea
              id="edit-camp-notes"
              className="mt-3 min-h-[110px] border-line2 bg-background/70 leading-relaxed"
              placeholder="What you sell, who buys it, pains it solves, buying signals — anything helps."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={8000}
            />
          </div>

          <div>
            <p className="text-sm font-medium tracking-tight">Targeting filters</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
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
              <p className="mt-2 text-[11px] text-inkfaint">{countFilters(filters)} filter{countFilters(filters) === 1 ? "" : "s"} selected.</p>
            )}
          </div>

          {savedId === campaign?.id && !reanalyzing && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-goldline/50 bg-goldsoft/40 px-3.5 py-2.5">
              <p className="flex items-center gap-2 text-xs text-gold">
                <Check className="h-3.5 w-3.5 flex-none" /> Saved. Targeting changed — rebuild the AI understanding?
              </p>
              <Button size="sm" variant="outline" className="h-7 border-goldline text-gold hover:bg-goldsoft" onClick={() => void reanalyze()} disabled={reanalyzing || saving}>
                {reanalyzing ? <Loader2 className="h-3 w-3 animate-spin" /> : <BrainCircuit className="h-3 w-3" />}
                Re-run AI understanding
              </Button>
            </div>
          )}
        </div>

        <div className={cn("flex items-center justify-end gap-2 border-t border-line px-6 py-4")}>
          <Button variant="ghost" className="text-inkmuted" onClick={() => onOpenChange(false)} disabled={saving || reanalyzing}>
            {savedId === campaign?.id ? "Close" : "Cancel"}
          </Button>
          <Button onClick={() => void save(false)} disabled={saving || reanalyzing || !targetingChanged} aria-label="Save campaign changes">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
