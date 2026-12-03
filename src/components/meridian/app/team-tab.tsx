"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Users,
  UserPlus,
  Loader2,
  MoreHorizontal,
  ShieldCheck,
  UserCheck,
  UserX,
  ArrowLeftRight,
  Trash2,
  ArrowUpRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { EmptyState, Spinner } from "@/components/meridian/app/ui-bits";
import { api, type UserDto, type TeamDto, type TeamInviteDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

const STATUS_PILL: Record<string, { label: string; cls: string }> = {
  pending: { label: "Pending", cls: "border-goldline bg-goldsoft text-gold" },
  accepted: { label: "Accepted", cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400" },
  revoked: { label: "Revoked", cls: "border-line bg-ink/5 text-inkfaint" },
};

function StatusPill({ status }: { status: string }) {
  const s = STATUS_PILL[status] || STATUS_PILL.pending;
  return (
    <Badge variant="outline" className={cn("flex-none font-mono text-[10px] uppercase tracking-wider", s.cls)}>
      {s.label}
    </Badge>
  );
}

function RoleBadge({ role }: { role: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "flex-none font-mono text-[10px] uppercase tracking-wider",
        role === "admin" ? "border-line2 bg-ink/5 text-ink" : "border-line bg-ink/5 text-inkfaint"
      )}
    >
      {role}
    </Badge>
  );
}

type MemberPatch = { status?: "pending" | "accepted" | "revoked"; role?: "admin" | "member" };

export default function TeamTab({ user }: { user: UserDto }) {
  const { toast } = useToast();
  const [team, setTeam] = useState<TeamDto | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
  const [sending, setSending] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const res = await api.getTeam();
      setTeam(res);
    } catch (err) {
      toast({ title: "Could not load the team", description: err instanceof Error ? err.message : "Please try again.", variant: "destructive" });
      setLoadFailed(true);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  async function sendInvite() {
    const email = inviteEmail.trim();
    if (!email) {
      toast({ title: "Enter an email address", variant: "destructive" });
      return;
    }
    setSending(true);
    try {
      await api.inviteMember(email, inviteRole, inviteName.trim() || undefined);
      toast({ title: "Invite sent", description: `Invite sent to ${email} — they'll appear as pending` });
      setInviteEmail("");
      setInviteName("");
      await load();
    } catch (err) {
      toast({ title: "Could not send invite", description: err instanceof Error ? err.message : "Please try again.", variant: "destructive" });
    } finally {
      setSending(false);
    }
  }

  async function patchMember(invite: TeamInviteDto, patch: MemberPatch, successMsg: { title: string; description: string }) {
    setBusyId(invite.id);
    try {
      await api.patchTeamMember(invite.id, patch);
      await load();
      toast(successMsg);
    } catch (err) {
      toast({ title: "Could not update member", description: err instanceof Error ? err.message : "Please try again.", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  }

  async function removeMember(invite: TeamInviteDto) {
    setBusyId(invite.id);
    try {
      await api.removeTeamMember(invite.id);
      await load();
      toast({ title: "Member removed", description: `${invite.email} was removed from the workspace.` });
    } catch (err) {
      toast({ title: "Could not remove member", description: err instanceof Error ? err.message : "Please try again.", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  }

  if (team === null) {
    if (loadFailed) {
      return (
        <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-8">
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="Team unavailable"
            description="We couldn't reach the team service. Your seats and invites are safe — try again."
            action={
              <Button variant="outline" className="border-line2" onClick={() => void load()}>
                Try again
              </Button>
            }
          />
        </div>
      );
    }
    return (
      <div className="flex items-center justify-center py-32">
        <Spinner className="text-gold" />
      </div>
    );
  }

  const { seats, invites } = team;
  const pct = seats.included > 0 ? Math.min((seats.used / seats.included) * 100, 100) : 100;

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-8">
      <p className="mono-label">TEAM &amp; SEATS</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Invite your revenue team</h1>
      <p className="mt-1.5 text-sm text-inkmuted">Shared campaigns, briefs and reply triage — seats follow your plan.</p>

      {/* Seats usage */}
      <div className="glass mt-7 rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="mono-label text-[9.5px]">SEAT USAGE</p>
          <Badge variant="outline" className="border-goldline bg-goldsoft font-mono text-[10px] uppercase tracking-wider text-gold">
            {seats.planName} plan
          </Badge>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-ink/10">
          <div
            className={cn("h-full rounded-full transition-all", pct >= 100 ? "bg-destructive" : "bg-gold")}
            style={{ width: `${Math.max(pct, seats.used > 0 ? 4 : 0)}%` }}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-xs tabular-nums text-inkmuted">
            {seats.used} / {seats.included} seats used
          </p>
          <p className="text-xs text-inkfaint">
            <span className="font-mono tabular-nums text-ink">{seats.available}</span> available
          </p>
        </div>
        {seats.available === 0 && (
          <p className="mt-3 flex items-center gap-1.5 border-t border-line pt-3 text-xs text-gold">
            <ArrowUpRight className="h-3.5 w-3.5 flex-none" />
            Seat limit reached on the {seats.planName} plan — upgrade your plan to add more teammates.
          </p>
        )}
      </div>

      {/* Owner row */}
      <div className="glass mt-4 flex items-center gap-3 rounded-xl p-4 sm:px-5">
        <div className="flex h-9 w-9 flex-none items-center justify-center rounded-full border border-line2 bg-ink/5 text-gold">
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium tracking-tight">{user.email}</p>
          <p className="text-xs text-inkfaint">That&apos;s you — billing and seat management live here.</p>
        </div>
        <Badge variant="outline" className="flex-none border-goldline bg-goldsoft font-mono text-[10px] uppercase tracking-wider text-gold">
          Owner
        </Badge>
      </div>

      {/* Invite form */}
      <div className="glass mt-6 rounded-xl p-5 sm:p-6">
        <p className="mono-label text-[9.5px]">SEND AN INVITE</p>
        <form
          className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            void sendInvite();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="invite-email" className="text-xs text-inkmuted">
              Work email
            </Label>
            <Input
              id="invite-email"
              type="email"
              placeholder="teammate@company.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="border-line2 bg-ink/5"
              autoComplete="off"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="invite-name" className="text-xs text-inkmuted">
              Name (optional)
            </Label>
            <Input
              id="invite-name"
              placeholder="Jordan Vale"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              className="border-line2 bg-ink/5"
              autoComplete="off"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-inkmuted">Role</Label>
            <Select value={inviteRole} onValueChange={(v) => setInviteRole(v === "admin" ? "admin" : "member")}>
              <SelectTrigger className="w-full border-line2 bg-ink/5 sm:w-[110px]" aria-label="Invite role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="border-line bg-popover">
                <SelectItem value="member">Member</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={sending} className="h-9 w-full bg-gold text-black hover:bg-gold/90 sm:w-auto">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Send invite
            </Button>
          </div>
        </form>
      </div>

      {/* Invite list */}
      <div className="mt-6">
        <div className="flex items-center justify-between">
          <p className="mono-label text-[9.5px]">TEAM MEMBERS</p>
          <p className="font-mono text-xs tabular-nums text-inkfaint">{invites.length}</p>
        </div>
        <div className="mt-3 space-y-2">
          {invites.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No teammates yet"
              description="Invite an SDR or account executive and they'll share your campaigns, briefs and reply triage."
            />
          ) : (
            invites.map((invite) => {
              const busy = busyId === invite.id;
              return (
                <div key={invite.id} className="glass rounded-lg p-4 transition-colors hover:border-line2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-medium tracking-tight">{invite.name || invite.email}</p>
                        <RoleBadge role={invite.role} />
                        <StatusPill status={invite.status} />
                      </div>
                      <p className="mt-1 truncate text-sm text-inkmuted">
                        {invite.name ? invite.email : `Invited ${new Date(invite.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`}
                        {invite.name && (
                          <span className="text-inkfaint"> · Invited {new Date(invite.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                        )}
                      </p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 flex-none text-inkfaint" aria-label={`More actions for ${invite.name || invite.email}`} disabled={busy}>
                          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="border-line bg-popover">
                        {invite.status === "pending" && (
                          <DropdownMenuItem
                            onClick={() =>
                              void patchMember(invite, { status: "accepted" }, { title: "Member joined", description: `${invite.email} accepted the invite (demo).` })
                            }
                            className="gap-2 text-inkmuted focus:text-ink"
                          >
                            <UserCheck className="h-3.5 w-3.5" /> Simulate accept (demo)
                          </DropdownMenuItem>
                        )}
                        {invite.status !== "revoked" && (
                          <DropdownMenuItem
                            onClick={() =>
                              void patchMember(invite, { status: "revoked" }, { title: "Seat revoked", description: `${invite.email}'s seat is now free.` })
                            }
                            className="gap-2 text-inkmuted focus:text-ink"
                          >
                            <UserX className="h-3.5 w-3.5" /> Revoke seat
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          onClick={() => {
                            const nextRole = invite.role === "admin" ? "member" : "admin";
                            void patchMember(invite, { role: nextRole }, { title: "Role updated", description: `${invite.email} is now ${nextRole}.` });
                          }}
                          className="gap-2 text-inkmuted focus:text-ink"
                        >
                          <ArrowLeftRight className="h-3.5 w-3.5" /> Change role to {invite.role === "admin" ? "Member" : "Admin"}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator className="bg-line" />
                        <DropdownMenuItem
                          onClick={() => void removeMember(invite)}
                          className="gap-2 text-destructive focus:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
