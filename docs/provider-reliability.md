# Meridian provider reliability

See the [changed files](#changed-files) and [server environment template](../.env.example). This change includes a database migration. No package changes are needed.

## Rollout

1. Use an isolated staging database. Check that both `POSTGRES_PRISMA_URL` and `POSTGRES_URL_NON_POOLING` point to it. Keep the existing session and integration encryption secrets.
2. Run the commands below in the repository. Review pending migrations first, since deploy applies every pending migration.

```sh
npx prisma generate
npx prisma migrate status
npx prisma migrate deploy
npx prisma migrate status
```

3. The [additive migration](../prisma/migrations/20261222170000_provider_resilience/migration.sql) adds item progress, retry scheduling and target details to CampaignJob, a briefPending flag on Prospect and two server-only tables with row level security. Keep Prisma's server connection authorized to read and update these tables. The existing production build runs migrate deploy after Next.js succeeds. Preview builds skip this step.
4. Configure secrets below for the deployment, then run the staging plan. A preview must use a database with the migration. Check that the [Vercel Queues](https://vercel.com/docs/queues/sdk) subscription for `meridian-research` delivers to `/api/queues/research` and that the two schedules in vercel.json are active after release. The queue sends only a job ID. Local development uses Next.js after-response work and needs the server to stay running.
5. If a rollback is required, pause new runs and let workers finish before reverting the application. Leave the additive tables and columns in place. Keep the old deployment's secrets until the rollback window closes.

## Server environment

| Purpose | Set or verify |
| --- | --- |
| Search | `EXA_API_KEY`, `BRAVE_API_KEY`, `FIRECRAWL_API_KEY` and optional `TAVILY_API_KEY`. Configure at least two independent web sources for failover. Firecrawl needs a page URL. An existing `RESEARCH_<PROVIDER>_ENABLED=false` overrides a key. |
| AI | `AI_GATEWAY_API_KEY`, `AI_GATEWAY_MODEL` (default `openai/gpt-4.1-mini`) and comma-separated `AI_GATEWAY_FALLBACK_MODELS` (default `anthropic/claude-haiku-4.5`). Server-provided Vercel OIDC can authenticate model calls when no API key is supplied. The balance check uses the explicit API key. |
| Independent AI backup | Optional `OPENAI_API_KEY` and `OPENAI_MODEL` (default `gpt-4.1-mini`). This is the only direct fallback if the entire Gateway is unavailable. |
| Contact reveal | Keep encrypted per-user Apollo and Lusha credentials. Optional `PDL_API_KEY` enables the final People Data Labs lookup. No global Apollo or Lusha key is needed. |
| Alerts and schedules | `OWNER_EMAILS` is the comma-separated owner access list and alert destination. Set `CRON_SECRET`, `RESEND_API_KEY` and a verified `PROVIDER_ALERT_FROM` or existing `PASSWORD_RESET_FROM`. Keep all secrets server-side. |
| Usage | Optional integer limits `EXA_DAILY_LIMIT`, `BRAVE_DAILY_LIMIT`, `FIRECRAWL_DAILY_LIMIT`, `TAVILY_DAILY_LIMIT`, `AI_GATEWAY_DAILY_LIMIT`, `OPENAI_DAILY_LIMIT`, `READER_DAILY_LIMIT`, `PDL_DAILY_LIMIT`, `APOLLO_DAILY_LIMIT`, `LUSHA_DAILY_LIMIT`. Contact limits for user keys are per user. All Gateway models share the Gateway limit. |
| Balance reporting | Optional `EXA_SERVICE_KEY` is only for the Exa team credit query. Optional `EXA_CREDIT_ALLOWANCE` and `AI_GATEWAY_CREDIT_ALLOWANCE` in USD, and `PDL_CREDIT_ALLOWANCE` in credits, supply totals for balances reported without a plan size. |

After verification, retire `LLM_PROVIDER`, `LLM_MODEL`, `LLM_BASE_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GROQ_API_KEY`, `GROQ_MODEL`, `DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` from Meridian if present. The new code does not read them. Review the configured OpenAI key before enabling direct calls, since it now goes only to OpenAI's API.

## What happens during an outage

- Prospect research runs Exa and Brave concurrently with optional Tavily. Firecrawl fills thin evidence when a domain is available. A pending AI brief keeps evidence without consuming the account's brief allowance. A previous full brief remains available during refresh.
- Discovery tries Exa, Brave and Tavily in order and checks team pages for relevant companies. Every accepted contact needs one page showing the name, role and employer. AI outages expose unverified sources for review. Target account checks include Firecrawl, Exa and Brave. The website wizard tries Firecrawl, Exa contents, Brave snippets, optional Tavily and the existing public reader before offering a partial draft.
- News runs the three web sources concurrently. A relevant dated headline can appear without AI. The daily signal job runs at 03:00 UTC and also checks for stalled deliveries. Existing signals remain available if there is no fresh evidence.
- Each delivery handles a discovery round, one target account or up to six leads in parallel. PostgreSQL leases, per-item savepoints, usage records and progress protect work across retries. Retry waits are 15 seconds, 1 minute, 4 minutes and 16 minutes. Five total attempts lead to **needs attention**. The campaign admin who started the run can retry one item. Start the retry before replacing the completed run with a new one in the same campaign lane.
- Search and page caches are fresh for 24 hours. Older evidence can be used for up to 30 days after expiration with an **older results** label. A forced refresh and a new daily signal run request new search results. A lead with no usable evidence can need attention.
- Requests normally have an eight-second budget. A 429 or 5xx can retry once with jitter if time remains. Three consecutive failures pause the source for ten minutes. Gateway breakers are per model. Logs contain task, provider, duration, status and sanitized diagnostics. Request bodies and credentials are omitted.
- Usage counts requests including retries and probes in UTC. Requests are separate from vendor billing units. Alerts cover 20% used, 20% remaining, repeated auth or credit errors and failed daily checks. Normal calls back off at 95% of the configured daily limit or at 5% reported balance remaining. Configure limits or allowances to enable percentage alerts where a provider does not supply a plan size.
- Owners can visit `/owner/health`. The Gateway row includes all its model rows. Credit snapshots use [AI Gateway](https://vercel.com/docs/ai-gateway/observability-and-spend/usage), [Exa](https://exa.ai/docs/reference/team-management/get-team-credits), [Firecrawl](https://docs.firecrawl.dev/api-reference/v2-endpoint/credit-usage), [Tavily](https://docs.tavily.com/documentation/api-reference/endpoint/usage), [Brave's monthly headers](https://api-dashboard.search.brave.com/documentation/guides/rate-limiting) and the PDL balance header when returned. Missing balances display as unreported.
- The daily 02:00 UTC health check bypasses cached results and the circuit breaker. It tests enabled search providers, the public reader, every configured model, PDL if configured and owner-connected Apollo and Lusha credentials only. Probes and daily searches can consume credits. A failed check returns HTTP 503 and attempts an owner email. Check the returned `notified` value and logs if delivery fails.

## Verification

The automated suite uses simulated upstream responses, simulated queue delivery and an isolated PostgreSQL database with the actual migration chain. It does not test live credentials or deliver emails. Run from PowerShell with a recent Node.js version.

```powershell
$env:TEST_RESEARCH_DB = "1"
node --test tests/*.test.cjs scripts/*.test.cjs
npx tsc --noEmit
$env:VERCEL_ENV = "development"
npm run build
```

### Staging plan

1. Remove each search key separately, restart or redeploy and use uncached inputs. Run prospect research, web discovery, a target account, website ICP, signals and a playbook. Check backup indicators, unique URLs and same-page contact evidence. Disconnect each test user's contact integration in turn. Confirm that a real miss gives no number and a do-not-call flag stops fallback.
2. Warm the caches, expire the staging entries, then disable all four search keys. Repeat the same queries and check the older results label. Try a new company and an unreadable website. Expect no invented evidence, an editable partial ICP, existing signals preserved and an actionable item status. Restore the keys.
3. Set an invalid primary model with a working fallback. Confirm the backup succeeds in the logs. Then break all model calls. Expect pending briefs and no charge, unverified discovery links and raw news. Restore service and retry the pending item.
4. Import a ten-row CSV, make one row fail using a staging provider stub and close the tab. Reopen the campaign. Expect nine saved results and one retrying row. After five attempts retry just that item. Verify ten completed briefs, ten charges total and no duplicates on redelivery.
5. Trigger the authenticated check below. Expect HTTP 401 without the secret, HTTP 200 with healthy providers and HTTP 503 with a deliberately broken test credential. Confirm the owner receives the failure alert. Inspect the health page as an owner and confirm a non-owner cannot open it. Restore staging credentials.

```powershell
Invoke-RestMethod -Uri "$env:MERIDIAN_STAGING_URL/api/cron/provider-health" -Headers @{ Authorization = "Bearer $env:CRON_SECRET" }
```

`MERIDIAN_STAGING_URL` is the base URL for this shell command only.

## Changed files

### Modified

- `.env.example`
- `README.md`
- `docs/campaign-intelligence-pilot.md`
- `prisma/schema.prisma`
- `scripts/multi-provider-research.test.cjs`
- `scripts/sample-quality.test.cjs`
- `src/app/api/campaigns/[id]/bulk/route.ts`
- `src/app/api/campaigns/[id]/integrations-sync/route.ts`
- `src/app/api/campaigns/[id]/research-batch/route.ts`
- `src/app/api/campaigns/[id]/target-account/route.ts`
- `src/app/api/cron/signals/route.ts`
- `src/app/api/gtm/playbooks/route.ts`
- `src/app/api/prospects/[id]/apollo-phone/route.ts`
- `src/app/api/prospects/[id]/research/route.ts`
- `src/app/api/prospects/workspace/route.ts`
- `src/app/api/queues/research/route.ts`
- `src/app/api/research-preview/route.ts`
- `src/app/owner/page.tsx`
- `src/components/meridian/app/campaign-detail.tsx`
- `src/components/meridian/app/playbooks-view.tsx`
- `src/components/meridian/app/prospect-drawer.tsx`
- `src/components/meridian/app/prospect-tracking.tsx`
- `src/components/meridian/app/prospects-workspace.tsx`
- `src/components/meridian/app/signals-panel.tsx`
- `src/components/meridian/app/target-account-dialog.tsx`
- `src/components/meridian/app/website-icp-card.tsx`
- `src/components/meridian/auth/research-preview.tsx`
- `src/lib/ai.ts`
- `src/lib/auth.ts`
- `src/lib/campaign-intelligence-server.ts`
- `src/lib/campaign-intelligence.ts`
- `src/lib/campaign-leads.ts`
- `src/lib/client-api.ts`
- `src/lib/research/index.ts`
- `src/lib/research/job-steps.ts`
- `src/lib/research/jobs.ts`
- `src/lib/research/request.ts`
- `src/lib/research/settings.ts`
- `src/lib/research/types.ts`
- `src/lib/research/web-search.ts`
- `src/lib/types.ts`
- `tests/research-jobs.test.cjs`
- `vercel.json`

### Added

- `docs/provider-reliability.md`
- `prisma/migrations/20261222170000_provider_resilience/migration.sql`
- `src/app/api/cron/provider-health/route.ts`
- `src/app/owner/health/page.tsx`
- `src/components/meridian/app/job-items.tsx`
- `src/lib/ai/index.ts`
- `src/lib/provider-health.ts`
- `src/lib/reliability.ts`
- `src/lib/research/work-items.ts`
- `src/lib/search/brave.ts`
- `src/lib/search/contacts.ts`
- `src/lib/search/exa.ts`
- `src/lib/search/firecrawl.ts`
- `src/lib/search/index.ts`
- `src/lib/search/page-cache.ts`
- `src/lib/search/page.ts`
- `src/lib/search/tavily.ts`

### Removed

- `src/lib/llm.ts`
- `src/lib/research/brave.ts`
- `src/lib/research/exa.ts`
- `src/lib/research/firecrawl.ts`
