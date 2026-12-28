"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Match = {
  id: string;
  company: string;
  fit: string;
  opener: string;
  evidence: string;
  sourceUrl: string;
  sourceTitle: string;
  sourceDate: string;
  status: "pending" | "approved" | "rejected";
  reason: string | null;
};

type Playbook = {
  id: string;
  name: string;
  brief: string;
  query: string;
  matches: Match[];
};

const template = {
  name: "Salesforce services opportunities",
  query: '"Salesforce CPQ" OR "Revenue Cloud" hiring United States jobs',
  brief: "Find US companies hiring for Salesforce CPQ or Revenue Cloud. Exclude staffing firms and Salesforce consultancies hiring for client projects. Prioritize companies hiring for their own implementation or migration. Draft an opener for Salesforce implementation services.",
};

async function request<T>(body?: Record<string, unknown>): Promise<T> {
  const response = await fetch("/api/gtm/playbooks", body ? {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  } : { cache: "no-store" });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Could not load playbooks.");
  return result as T;
}

export default function PlaybooksView() {
  const [playbooks, setPlaybooks] = useState<Playbook[]>([]);
  const [selected, setSelected] = useState("");
  const [draft, setDraft] = useState({ name: "", brief: "", query: "" });
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("loading");
  type Headline = { title: string; url: string; older?: boolean };
  const [headlines, setHeadlines] = useState<Headline[]>([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Match["status"]>("pending");
  const playbook = playbooks.find((item) => item.id === selected) ?? playbooks[0];

  useEffect(() => {
    let active = true;
    request<{ playbooks: Playbook[] }>()
      .then((result) => { if (active) setPlaybooks(result.playbooks); })
      .catch((err: Error) => { if (active) setError(err.message); })
      .finally(() => { if (active) setBusy(""); });
    return () => { active = false; };
  }, []);

  async function perform(action: string, fields: Record<string, unknown>) {
    setBusy(action);
    setError("");
    setNotice(""); setHeadlines([]);
    try {
      const result = await request<{ playbook?: Playbook; found?: number; notice?: string; headlines?: Headline[] }>({ action, ...fields });
      if (result.playbook) {
        setSelected(result.playbook.id);
        setDraft({ name: "", query: "", brief: "" });
        setFilter("pending");
      }
      const refreshed = await request<{ playbooks: Playbook[] }>();
      setPlaybooks(refreshed.playbooks);
      if (action === "run") {
        setFilter("pending");
        setHeadlines(result.headlines ?? []);
        setNotice(result.notice || (result.found ? result.found + " new accounts ready for review." : "No new matching accounts found."));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy("");
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void perform("save", draft);
  }

  const matches = playbook?.matches.filter((match) => match.status === filter) ?? [];

  return (
    <div className="desk-page space-y-5">
      <header className="desk-page-header">
        <div>
          <p className="mono-label">GTM automation</p>
          <h1 className="mt-1 text-[24px] font-bold tracking-[-0.025em] text-ink">Playbooks</h1>
          <p className="mt-1 text-sm text-inkmuted">Save account research rules and review matches backed by public sources.</p>
        </div>
      </header>
      {error && <p role="alert" className="rounded-lg border border-destructive/50 p-3">{error}</p>}
      <p role="status" className={notice || busy === "loading" ? "text-sm" : "sr-only"}>
        {busy === "loading" ? "Loading playbooks…" : notice}
      </p>
      {headlines.map(h => <a key={h.url} className="block text-sm underline" href={h.url} target="_blank" rel="noopener noreferrer">{h.older && "Older results · "}{h.title}</a>)}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(16rem,1fr)_minmax(0,2fr)]">
        <form onSubmit={save} className="space-y-4 rounded-xl border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">New playbook</h2>
            <Button type="button" size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => setDraft(template)}>Use Salesforce template</Button>
          </div>
          <div className="space-y-2">
            <Label htmlFor="playbook-name">Name</Label>
            <Input id="playbook-name" required maxLength={100} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="playbook-brief">Account criteria and exclusions</Label>
            <textarea id="playbook-brief" required minLength={20} maxLength={2000} rows={5} className="w-full rounded-md border bg-transparent p-2 text-sm"
              value={draft.brief} onChange={(e) => setDraft({ ...draft, brief: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="playbook-query">Web search query</Label>
            <Input id="playbook-query" required minLength={5} maxLength={300} value={draft.query} onChange={(e) => setDraft({ ...draft, query: e.target.value })} />
          </div>
          <Button type="submit" disabled={Boolean(busy)}>{busy === "save" ? "Saving…" : "Save playbook"}</Button>
        </form>
        {playbook && (
          <section className="min-w-0 space-y-4 rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="grid min-w-0 gap-2">
                <Label htmlFor="active-playbook">Saved playbooks</Label>
                <select id="active-playbook" className="max-w-full rounded-md border bg-background p-2 text-sm" disabled={Boolean(busy)} value={playbook.id}
                  onChange={(e) => { setSelected(e.target.value); setFilter("pending"); setNotice(""); setHeadlines([]); }}>
                  {playbooks.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </div>
              <Button disabled={Boolean(busy)} onClick={() => void perform("run", { id: playbook.id })}>{busy === "run" ? "Researching…" : "Run research"}</Button>
            </div>
            <p className="text-sm text-muted-foreground">{playbook.brief}</p>
            <div aria-label="Review status" className="flex flex-wrap gap-2">
              {(["pending", "approved", "rejected"] as const).map((status) => (
                <Button key={status} aria-pressed={filter === status} size="sm" variant={filter === status ? "secondary" : "ghost"} onClick={() => setFilter(status)}>
                  {status === "pending" ? "Needs review" : status === "approved" ? "Approved" : "Rejected"}
                </Button>
              ))}
            </div>
            {!matches.length && <p className="text-sm text-muted-foreground">{filter === "pending" ? "No accounts waiting for review. Run research to search for matches." : "No accounts with this review status."}</p>}
            {matches.map((match) => (
              <article key={match.id} className="space-y-3 rounded-lg border p-4 text-sm">
                <h3 className="text-base font-semibold">{match.company}</h3>
                <p>{match.fit}</p>
                <blockquote className="border-l-2 pl-3 text-muted-foreground">{match.evidence}</blockquote>
                <div className="flex flex-wrap gap-2">
                  <a href={match.sourceUrl} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-4">{match.sourceTitle || "View source"}</a>
                  {match.sourceDate && <span className="text-muted-foreground">{match.sourceDate}</span>}
                </div>
                <p><strong>Suggested opener</strong><br />{match.opener}</p>
                {match.reason && <p className="text-muted-foreground">{match.reason}</p>}
                {match.status === "pending" && (
                  <div className="space-y-2">
                    <Label htmlFor={"reason-" + match.id}>Rejection reason (optional)</Label>
                    <Input id={"reason-" + match.id} maxLength={500} value={reasons[match.id] || ""}
                      onChange={(e) => setReasons({ ...reasons, [match.id]: e.target.value })} />
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" disabled={Boolean(busy)} onClick={() => void perform("review", { id: match.id, status: "approved" })}>Approve</Button>
                      <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => void perform("review", { id: match.id, status: "rejected", reason: reasons[match.id] })}>Reject</Button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
