# Meridian

Meridian is a B2B sales research workspace. Find named decision-makers, see the evidence behind each recommendation, and prepare a first conversation.

**[Open Meridian](https://meridian-one-flame.vercel.app/)** · [Product overview](https://meridian-one-flame.vercel.app/research/product) · [Pricing](https://meridian-one-flame.vercel.app/research/pricing) · [Connect ChatGPT](https://meridian-one-flame.vercel.app/connect/chatgpt)

## How it works

1. **Define your buyer.** Create a campaign with the roles, industries, regions, and company characteristics you want to target.
2. **Bring in prospects.** Find people through public web research, import a spreadsheet, or connect Apollo or Lusha using your own API keys.
3. **Review the evidence.** Open each prospect’s brief to see fit, possible buying signals, and source links. Check the sources before using a claim in outreach.
4. **Act on your list.** Prioritize prospects, save them to your watchlist, draft email and LinkedIn messages, update CRM status, and export a CSV.

## Try it

- **Workspace** — Create an account and start a 7-day free trial with 20 research briefs — no card required. After the trial, new research pauses until you choose a plan; campaigns and saved briefs stay viewable. Plans (all read from the single catalogue in `src/lib/entitlements.ts`):
  - **Solo — $29/month** ($24/month billed annually): 1 seat, 3 active campaigns, 200 briefs per month.
  - **Team — $79/month** ($66/month billed annually): 3 seats including admin, 10 active campaigns, 600 shared briefs per month.
  - **Scale — $199/month** ($166/month billed annually): 10 seats, unlimited campaigns, 2,000 briefs per month, API access and custom playbooks.
  - **Enterprise** — custom seats, campaigns and briefs.
  - A brief covers one researched lead; re-research uses another brief, and imports and discovery use none. Brief allowances are capped at price ÷ (4 × measured cost per brief) — a 75% gross-margin floor. Online checkout is not open yet: every purchase CTA requests access and Meridian activates paid plans after payment is confirmed.
- **Managed research** — [Request a free sample](https://meridian-one-flame.vercel.app/research/managed) of three named prospects. Reviewed rows include a current role, company, public contact route, and evidence supporting the match.
- **ChatGPT** — Work with campaigns, prospects, research briefs, and saved drafts through the Meridian connection. Mailbox sync and live sending from Meridian are pending.

## Run locally

Meridian uses Next.js, TypeScript, Prisma, and PostgreSQL. Install Bun and provision a development database before running migrations.

1. Copy [`.env.example`](.env.example) to `.env`. Set the two PostgreSQL connection URLs and a session secret. To use web research, configure a supported model and the server-side keys `EXA_API_KEY`, `BRAVE_API_KEY`, and `FIRECRAWL_API_KEY`.
2. Install dependencies and prepare the database.

   ```sh
   bun install
   bunx prisma migrate deploy
   bunx next dev
   ```

3. Open [localhost:3000](http://localhost:3000).

## Campaign search and research

Vercel delivers the `meridian-research` topic to `/api/queues/research`. Each delivery processes one search round or up to six prospects. PostgreSQL records progress, results and brief charges together. The campaign view can be closed and reopened while work continues. Outside Vercel, Next.js runs the same worker after the response. Keep the development server running.

Set a separate random `CRON_SECRET` in production. Vercel invokes `/api/cron/signals` daily at 03:00 UTC. The authenticated job checks watched, researched, contacted and qualified prospects, excludes rejected leads and archived campaigns, and recovers stalled jobs. Manual refresh starts a new search. Both use search-provider credits. Repeated checks deduplicate by campaign, lead, source URL and publication date.

Configure Exa, Brave and optionally Tavily for open-web discovery. Firecrawl adds company pages. Gateway models run in order, followed by an optional direct OpenAI key. Pending briefs retain evidence without charging the account. See [provider reliability](docs/provider-reliability.md) for setup, the daily 02:00 UTC health check, migration and outage tests.

Run `node --test scripts/*.test.cjs tests/*.test.cjs` for the automated suite. Set `TEST_RESEARCH_DB=1` to include a temporary embedded PostgreSQL cluster, the migration chain, and a 100-lead run with simulated providers.
