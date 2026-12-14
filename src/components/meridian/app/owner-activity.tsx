"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";

type Event = { id: string; createdAt: string; action: string };

const labels: Record<string, string> = {
  "auth.signup": "New signup",
  "auth.login.success": "Email sign-in",
  "auth.google.success": "Google sign-in",
  "auth.login.failed": "Failed login attempt",
  "auth.login.rate_limited": "Login attempt blocked by rate limit",
  "research.preview": "Public prospect search",
  "research.managed_request": "Managed research request",
  "research.single": "Prospect researched",
  "research.batch": "Batch research completed",
};

function label(action: string) {
  return labels[action] ?? action.replace(/[._]/g, " ");
}

export default function OwnerActivity({ showFeed = false }: { showFeed?: boolean }) {
  const { toast } = useToast();
  const [events, setEvents] = useState<Event[]>();
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let busy = false;
    let lastId: string | undefined;
    const controller = new AbortController();
    async function refresh() {
      if (!active || busy || document.hidden) return;
      busy = true;
      try {
        const response = await fetch("/api/owner/activity", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Activity unavailable");
        const { events: current } = await response.json() as { events: Event[] };
        if (!active) return;
        if (showFeed) setEvents(current);
        setError(false);
        if (current[0] && lastId !== undefined && current[0].id !== lastId) {
          const count = current.findIndex((entry) => entry.id === lastId);
          toast({
            title: count === 1 || (!lastId && current.length === 1) ? label(current[0].action) : "New Meridian activity",
            description: count > 1 ? `${count} new events. View the Owner Dashboard for details.` : "See recent events in the Owner Dashboard.",
          });
        }
        lastId = current[0]?.id ?? "";
      } catch {
        if (active && showFeed) setError(true);
      } finally {
        busy = false;
      }
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 15_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [showFeed, toast]);

  if (!showFeed) return null;
  return (
    <section className="mt-6 rounded-xl border border-line bg-panel p-5" aria-labelledby="owner-activity-heading">
      <h2 id="owner-activity-heading" className="text-lg font-semibold">Recent activity</h2>
      <p className="mt-1 text-sm text-inkmuted">Refreshes every 15 seconds while this tab is visible.</p>
      {error && <p role="status" className="mt-3 text-sm text-inkmuted">Activity is temporarily unavailable.</p>}
      {!events && !error && <p className="mt-3 text-sm text-inkmuted">Loading activity…</p>}
      {events?.length === 0 && <p className="mt-3 text-sm text-inkmuted">No activity recorded yet.</p>}
      {events && events.length > 0 && (
        <ul className="mt-3 divide-y divide-line">
          {events.map((event) => (
            <li key={event.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
              <span>{label(event.action)}</span>
              <time className="text-inkmuted" dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString()}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
