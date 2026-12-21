# Meridian

Meridian is a B2B sales research workspace. Find named decision-makers, see the evidence behind each recommendation, and prepare a first conversation.

**[Open Meridian](https://meridian-one-flame.vercel.app/)** · [Product overview](https://meridian-one-flame.vercel.app/research/product) · [Pricing](https://meridian-one-flame.vercel.app/research/pricing) · [Connect ChatGPT](https://meridian-one-flame.vercel.app/connect/chatgpt)

## How it works

1. **Define your buyer.** Create a campaign with the roles, industries, regions, and company characteristics you want to target.
2. **Bring in prospects.** Find people through public web research, import a spreadsheet, or connect Apollo or Lusha using your own API keys.
3. **Review the evidence.** Open each prospect’s brief to see fit, possible buying signals, and source links. Check the sources before using a claim in outreach.
4. **Act on your list.** Prioritize prospects, save them to your watchlist, draft email and LinkedIn messages, update CRM status, and export a CSV.

## Try it

- **Workspace** — Create an account to explore the app. The published workspace plan is **US$49/month** and includes up to 40 web-sourced prospects and 300 research runs per month. Paid activation is pending.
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
