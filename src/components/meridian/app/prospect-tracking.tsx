"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, type ProspectDto, type ProspectPatch } from "@/lib/client-api";
import { ProspectOutcome, ProspectSignal, ProspectTargetEvidence } from "./prospect-intelligence";

const DISPOSITIONS = [
  ["new", "New"],
  ["researched", "Researched"],
  ["contacted", "Contacted"],
  ["qualified", "Qualified"],
  ["archived", "Archived"],
] as const;

export function ProspectContact({ prospect, disabled, onUpdate, onPhoneImported }: {
  prospect: ProspectDto;
  disabled: boolean;
  onUpdate: (patch: ProspectPatch) => Promise<void>;
  onPhoneImported?: (phone: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmPhone, setConfirmPhone] = useState(false);
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneStatus, setPhoneStatus] = useState<"pending" | "unavailable" | "saved" | null>(null);
  const [phoneError, setPhoneError] = useState("");
  const canImportPhone = Boolean(onPhoneImported && !prospect.phone && !editing);
  const blocked = disabled || saving;

  async function importPhone() {
    if (!canImportPhone || phoneBusy || blocked) return;
    setPhoneBusy(true);
    setPhoneError("");
    try {
      const result = await api.importApolloPhone(prospect.id);
      setPhoneStatus(result.status);
      setConfirmPhone(false);
      if (result.status === "saved" && result.phone) onPhoneImported?.(result.phone);
    } catch (err) {
      setPhoneError(err instanceof Error ? err.message : "Phone lookup unavailable.");
    } finally {
      setPhoneBusy(false);
    }
  }

  async function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blocked) return;
    const fields = new FormData(event.currentTarget);
    const patch: ProspectPatch = {
      email: String(fields.get("email") ?? "").trim(),
      phone: String(fields.get("phone") ?? "").trim(),
    };
    setSaving(true);
    try {
      await onUpdate(patch);
      setPhoneError("");
      if (patch.email !== undefined) setEditing(false);
    } catch (err) {
      setPhoneError(err instanceof Error ? err.message : "Could not save contact details.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3 text-sm">
      {editing ? (
        <form className="grid gap-2 sm:grid-cols-2" onSubmit={saveContact}>
          <label className="grid gap-1 text-xs">Email <Input name="email" type="email" maxLength={160} defaultValue={prospect.email ?? ""} /></label>
          <label className="grid gap-1 text-xs">Phone number <Input name="phone" type="tel" maxLength={60} defaultValue={prospect.phone ?? ""} /></label>
          <div className="flex gap-2 sm:col-span-2">
            <Button size="sm" type="submit" disabled={blocked}>{saving ? "Saving…" : "Save contact"}</Button>
            <Button size="sm" type="button" variant="ghost" disabled={saving} onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-inkmuted">
          <div className="min-w-0 space-y-1 break-all">
            <p>Email: {prospect.email || "—"}</p>
            <p>Phone: {prospect.phone || "—"}</p>
          </div>
          <Button size="sm" type="button" variant="outline" disabled={blocked} onClick={() => setEditing(true)}>Edit contact</Button>
        </div>
      )}
      {canImportPhone && phoneStatus !== "unavailable" && (
        <div className="space-y-2">
          {confirmPhone ? (
            <>
              <p className="text-xs text-inkmuted">Phone lookup may use credits from Apollo, Lusha or People Data Labs.</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" type="button" disabled={blocked || phoneBusy} onClick={() => void importPhone()}>{phoneBusy ? "Requesting…" : "Request number"}</Button>
                <Button size="sm" type="button" variant="ghost" disabled={phoneBusy} onClick={() => setConfirmPhone(false)}>Cancel</Button>
              </div>
            </>
          ) : (
            <Button size="sm" type="button" variant="outline" disabled={blocked || phoneBusy} onClick={() => {
              if (phoneStatus === "pending") void importPhone();
              else setConfirmPhone(true);
            }}>
              {phoneBusy ? "Checking…" : phoneStatus === "pending" ? "Check Apollo result" : "Reveal phone"}
            </Button>
          )}
        </div>
      )}
      {phoneStatus === "pending" && <p role="status" className="text-xs text-inkmuted">Apollo is looking up this number. Check the result in a few seconds. Checking again uses the same request.</p>}
      {phoneStatus === "unavailable" && <p role="status" className="text-xs text-inkmuted">No confirmed direct number was found.</p>}
      {phoneStatus === "saved" && <p role="status" className="text-xs text-inkmuted">Phone number saved to the lead.</p>}
      {phoneError && <p role="alert" className="text-xs text-destructive">{phoneError}</p>}
    </div>
  );
}

export function ProspectTracking({ prospect, disabled, onUpdate, onPhoneImported }: {
  prospect: ProspectDto;
  disabled: boolean;
  onUpdate: (patch: ProspectPatch) => Promise<void>;
  onPhoneImported?: (phone: string) => void;
}) {
  const [saving, setSaving] = useState(false);

  async function save(patch: ProspectPatch) {
    if (disabled || saving) return;
    setSaving(true);
    try {
      await onUpdate(patch);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-line p-3 text-sm">
      <label className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">Disposition</span>
        <select
          className="rounded-md border border-line2 bg-popover px-2 py-1.5 text-ink"
          value={prospect.status}
          disabled={disabled || saving || prospect.status === "researching"}
          onChange={(event) => void save({ status: event.target.value }).catch(() => undefined)}
        >
          {prospect.status === "researching" && <option value="researching">Researching</option>}
          {DISPOSITIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <ProspectSignal prospect={prospect} />
      <ProspectOutcome prospect={prospect} onUpdate={save} disabled={disabled || saving} />
      <ProspectTargetEvidence prospect={prospect} />
      <ProspectContact
        key={prospect.id}
        prospect={prospect}
        disabled={disabled || saving || prospect.status === "researching"}
        onUpdate={save}
        onPhoneImported={onPhoneImported}
      />
    </div>
  );
}
