"use client";
import { useCallback, useEffect, useState } from "react";
import type { UserDto } from "@/lib/client-api";

type Member = { id: string; email: string; name: string | null; accountRole: string };
type Invite = { id: string; email: string; expiresAt: string };
type Campaign = { id: string; name: string };
type Prospect = { id: string; name: string; company: string | null; ownerId: string | null };

export default function AccountTeamTab({ user }: { user: UserDto }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [seats, setSeats] = useState(1);
  const [plan, setPlan] = useState("");
  const [email, setEmail] = useState("");
  const [link, setLink] = useState("");
  const [campaignId, setCampaignId] = useState("");
  const [memberId, setMemberId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const load = useCallback(() =>
    Promise.all([fetch("/api/account-team/invites"), fetch("/api/campaigns")]).then(async ([teamRes, campaignsRes]) => {
      if (teamRes.ok) { const team = await teamRes.json(); setMembers(team.members); setInvites(team.invites); setSeats(team.seats); setPlan(team.plan); }
      if (campaignsRes.ok) setCampaigns((await campaignsRes.json()).campaigns);
    }), []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (!campaignId) return; void fetch(`/api/campaigns/${campaignId}`).then(async (res) => { if (res.ok) setProspects((await res.json()).prospects); }); }, [campaignId]);

  async function invite() {
    const res = await fetch("/api/account-team/invites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
    const data = await res.json();
    if (!res.ok) return setNotice(data.error || "Could not create invitation.");
    setLink(data.link); setEmail(""); setNotice("Invitation created. Copy the link and send it to the invited person."); void load();
  }
  async function remove(id: string) {
    if (!window.confirm("Remove this member? Their leads will return to you and history will be kept.")) return;
    const res = await fetch(`/api/account-team/members/${id}`, { method: "DELETE" });
    setNotice(res.ok ? "Member removed. Their leads have returned to you." : "Could not remove member."); void load();
  }
  async function share() {
    const res = await fetch(`/api/campaigns/${campaignId}/share`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: memberId }) });
    setNotice(res.ok ? "Campaign shared for viewing." : "Could not share campaign.");
  }
  async function assign() {
    const res = await fetch(`/api/campaigns/${campaignId}/assign`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ownerId: memberId, prospectIds: selected }) });
    setNotice(res.ok ? `${selected.length} lead(s) assigned.` : "Could not assign leads.");
    if (res.ok) { setSelected([]); const fresh = await fetch(`/api/campaigns/${campaignId}`); if (fresh.ok) setProspects((await fresh.json()).prospects); }
  }

  if (user.accountRole === "MEMBER") return <section className="rounded-xl border border-line bg-panel p-5 text-ink"><h2 className="text-xl font-semibold">Team workspace</h2><p className="mt-2 text-inkmuted">You can view shared campaigns and update leads assigned to you. Your admin manages access and billing.</p></section>;
  const memberOptions = members.filter((m) => m.accountRole === "MEMBER");
  return <section className="space-y-6 rounded-xl border border-line bg-panel p-5 text-ink">
    <div><h2 className="text-xl font-semibold">Team access</h2><p className="text-sm text-inkmuted">{plan || "Loading"} · {members.length + invites.length}/{seats} seats including admin</p></div>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    <div className="flex flex-wrap gap-2"><input type="email" aria-label="Invite email" placeholder="Teammate email" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-lg border border-line bg-bg2 px-3 py-2 text-ink" /><button type="button" onClick={invite} className="rounded-lg bg-primary px-4 py-2 text-white">Invite member</button></div>
    {link && <div className="text-sm"><p>Share this invitation link with the invited person:</p><input readOnly aria-label="Invitation link" value={link} onFocus={(e) => e.currentTarget.select()} className="mt-1 w-full rounded-lg border border-line bg-bg2 p-2 text-ink" /></div>}
    <div className="space-y-2">{members.map((member) => <div key={member.id} className="flex items-center justify-between gap-2 rounded-lg border border-line p-3"><span>{member.email} · {member.accountRole}</span>{member.accountRole === "MEMBER" && <button type="button" onClick={() => remove(member.id)} className="text-sm underline">Remove</button>}</div>)}{invites.map((invite) => <p key={invite.id} className="text-sm text-inkmuted">Pending: {invite.email}</p>)}</div>
    {memberOptions.length > 0 && <div className="space-y-3 border-t border-line pt-5"><h3 className="font-semibold">Share and assign</h3><div className="flex flex-wrap gap-2"><select aria-label="Campaign" value={campaignId} onChange={(e) => { setCampaignId(e.target.value); setSelected([]); }} className="rounded-lg border border-line bg-bg2 p-2 text-ink"><option value="">Choose campaign</option>{campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><select aria-label="Member" value={memberId} onChange={(e) => setMemberId(e.target.value)} className="rounded-lg border border-line bg-bg2 p-2 text-ink"><option value="">Choose member</option>{memberOptions.map((m) => <option key={m.id} value={m.id}>{m.email}</option>)}</select><button type="button" disabled={!campaignId || !memberId} onClick={share} className="rounded-lg border border-line px-3 py-2 disabled:opacity-50">Share campaign</button></div>
      {campaignId && <div className="max-h-60 space-y-1 overflow-y-auto">{prospects.map((p) => <label key={p.id} className="flex gap-2 text-sm"><input type="checkbox" checked={selected.includes(p.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, p.id] : selected.filter((id) => id !== p.id))} />{p.name} · {p.company || "—"}</label>)}</div>}
      <button type="button" disabled={!memberId || !selected.length} onClick={assign} className="rounded-lg bg-primary px-4 py-2 text-white disabled:opacity-50">Assign selected leads</button>
    </div>}
  </section>;
}
