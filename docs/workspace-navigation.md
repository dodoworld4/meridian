# Workspace navigation: the post-login tool

This document defines how a signed-in user moves through the Meridian workspace.
It covers the information architecture (what lives where), the sidebar design, and
the behaviors that keep navigation predictable. The implementation lives in
`src/components/meridian/app/app-view.tsx`.

## Design principles

Drawn from how the top-rated sales tools on Capterra structure their workspaces
(ZoomInfo GTM Workspace, Mailshake, Leadfeeder, Apollo-style prospecting apps) and
from established B2B SaaS navigation practice:

1. **Sidebar, not top nav.** The product has well over six sections and users
   switch between them constantly during a working session. A left sidebar is the
   convention users already know from Slack, Notion, Linear and every CRM they
   have used.
2. **Group by intent, not by feature team.** Users ask "where is my daily list",
   "where do I see what the AI learned", "where are the charts", "where do I
   configure things". Sidebar sections answer those questions in that order:
   daily work first, intelligence and reporting in the middle, configuration last.
3. **7 or fewer items per group.** Flat lists beyond that become scan-negligent.
   Group labels give every item a context before the user reads its name.
4. **One primary action, always visible.** "New campaign" is the single most
   valuable action in the product. It stays pinned above the navigation on every
   screen, not only on Home.
5. **Global search is navigation.** ⌘K / Ctrl+K opens the command palette and
   prospect search from anywhere. Users who know what they want skip the sidebar
   entirely.
6. **No marketing noise in the nav.** No "NEW" badges that outlive their launch
   week, no upgrade banners mid-list. Plan status lives in one quiet card at the
   bottom of the sidebar.

## Information architecture

The workspace routes, grouped as rendered in the sidebar:

| Group | Item | Route | View component | Purpose |
| --- | --- | --- | --- | --- |
| Daily work | Home | `#/app` | `Overview` (in app-view) | Greeting, KPI strip, funnel snapshot, quick actions, plan usage, recent campaigns |
| Daily work | Campaigns | `#/app/campaigns` | `CampaignsList` | All campaigns; `#/app/new` opens the campaign wizard, `#/app/campaigns/:id` the campaign detail |
| Daily work | Prospects | `#/app/prospects` | `ProspectsWorkspace` | Filterable people list with the research brief pane (`?open=:id` deep link) |
| Daily work | Accounts | `#/app/accounts` | `AccountsWorkspace` | Companies view: groups prospects by account, watchlist entries |
| Intelligence | Command Center | `#/app/command` | `CommandCenterView` | Org-wide recommendations, outbound funnel, segments, outreach status |
| Intelligence | Sales Memory | `#/app/memory` | `MemoryView` | Learnings extracted from replies and meetings, with confidence and archive |
| Intelligence | Playbooks | `#/app/playbooks` | `PlaybooksView` | Reusable outbound playbooks |
| Reporting | CRM & Analytics | `#/app/crm` | `CrmView` | Revenue statistics, pipeline funnel, reply intents, lead sources, fit spread |
| Workspace | Integrations | `#/app/integrations` | `IntegrationsView` | Apollo / Lusha keys, CRM sync, deliverability, ChatGPT connection |
| Workspace | Settings | `#/app/settings` | `SettingsView` / `TeamTab` | Account, plan, team; members see a reduced team view |

Routes kept out of the sidebar on purpose:

- `#/app/insights` (`InsightsView`): duplicates the CRM & Analytics funnel for a
  legacy URL. Still resolves so old links do not break; not listed.
- `#/app/pilot`, `#/app/waitlist`: internal or owner-only screens.
- `#/app/meeting/:id`: reached from a campaign or a booking link, never from the nav.
- `#/book/:campaignId`: public, prospect-facing; outside the workspace shell.

## Sidebar specification

Order top to bottom:

1. **Logo** links Home.
2. **Search button** (⌘K) opens the command palette.
3. **New campaign** primary pill.
4. **Groups** with small uppercase labels: Daily work, Intelligence, Reporting,
   Workspace. Active item keeps the lime fill with `aria-current="page"`. Routes
   that belong to a section keep it highlighted: Campaigns is active for
   `campaigns`, `campaigns/:id`, `new` and `meeting/:id`.
5. **Owner Dashboard** link, owners only.
6. **Plan card**: plan name, usage bar against the brief allowance, Manage plan
   (paid) or Upgrade (trial/free).
7. **Log out**.

Behavior notes:

- Collapsed and mobile states render the same grouped list; on mobile it lives in
  a left sheet behind the hamburger. The sheet closes on every navigation.
- Every nav control is a `<button>` with `aria-label`; group labels are
  presentational text, not headings, so the tab order stays flat.
- View switching keeps the hash router (`parseHash` in `meridian-root.tsx`) as
  the single source of truth. The sidebar never deep-links around it.

## First-session experience

The path a brand-new user should walk, and where the UI supports it:

1. Sign up or log in. A signup with a pending free-research handoff lands on the
   campaign wizard (`#/app/new`) instead of an empty Home; everyone else lands on
   Home.
2. Home greets by first name, shows the KPI strip even when empty, and carries a
   three-card quick-action row: New campaign, Work your prospects, Connect data.
3. Creating a campaign walks the wizard, then the campaign detail page drives
   research and lead review.
4. The first research run hands off into the brief pane, which exposes the call
   script, draft email and next actions.
5. Integrations and Settings stay out of the way until the user needs a data
   provider, CRM sync or teammates.

## Deliberately removed

- `workspace-shell.tsx`: an earlier, competing shell (Today / Campaigns /
  Prospects / Accounts / Insights / Settings) that had drifted from the live
  product. Deleted so future work edits exactly one navigation.
- The `NEW` badges on Command Center, CRM & Analytics and Sales Memory: launch
  noise that would otherwise need manual retirement.

## Open follow-ups

- Collapse-to-icons mode for the sidebar (persisted per account) once a third
  group of views lands.
- Per-group keyboard shortcuts (g then c for campaigns and similar) if telemetry
  shows heavy palette use.
