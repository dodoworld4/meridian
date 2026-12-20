# Campaign intelligence and pilot results

## Migration and environment

Run these commands from the Meridian checkout against a staging database first. Use the project’s existing pooled and direct Postgres connection variables. Apply the migration before releasing app code that reads the new columns.

```sh
npx prisma migrate status
npx prisma migrate deploy
npx prisma generate
```

The migration adds nullable fields to Campaign and Prospect and creates WebsiteIcpCache and TargetAccountRun. It leaves existing campaign and prospect records intact. No new Vercel environment variables are required. Website and target company research use the existing `TAVILY_API_KEY` and signed-in research gateway credentials (`AI_GATEWAY_API_KEY` or Vercel OIDC). The platform owner view uses the existing `OWNER_EMAILS`. Website pages are fetched through the [Tavily Extract API](https://docs.tavily.com/documentation/api-reference/endpoint/extract).

## Files by feature

| Area | Files |
| --- | --- |
| Data model | `prisma/schema.prisma`, `prisma/migrations/20261220180000_campaign_intelligence_and_pilots/migration.sql` |
| Website ICP | `src/components/meridian/app/{campaign-wizard,website-icp-card}.tsx`, `src/app/api/campaigns/{route.ts,website-icp/route.ts,[id]/route.ts,[id]/analyze/route.ts}` |
| Target account research | `src/components/meridian/app/target-account-dialog.tsx`, `src/app/api/campaigns/[id]/target-account/route.ts` |
| Research, sourcing and feedback | `src/lib/{ai,llm,campaign-intelligence,campaign-intelligence-server,validation,types,client-api}.ts`, `src/app/api/campaigns/[id]/{source,research-batch}/route.ts`, `src/app/api/prospects/{[id]/route.ts,[id]/research/route.ts,workspace/route.ts}`, `src/components/meridian/app/{campaign-detail,prospect-tracking,prospect-intelligence,prospects-workspace}.tsx` |
| Pilot views | `src/lib/pilot-results.ts`, `src/app/api/{pilot,admin/pilots}/route.ts`, `src/components/meridian/{meridian-root.tsx,app/app-view.tsx,app/pilot-results-view.tsx}`, `src/app/owner/page.tsx` |
| Hot lead totals | `src/app/api/{stats,command-center}/route.ts` |

## How to test

1. **Website to ICP.** Sign in as an active account admin. Open **New campaign**, enter your company website, and select **Analyze website**. Check the public source links. Edit the offer, add and remove a persona and select **Confirm ICP**, then **Save and review targeting**. Reopen the campaign and check that the confirmed offer and personas persisted. Repeat with a blocked or thin site and choose the manual path. Changing or analyzing an ICP draft requires confirmation before it can be saved.
2. **Target account.** Open the campaign and select **Research a target account**. Search a public company with a leadership or team page. Check the source behind the named person and role, the suggested fit and confidence, and any contact label. Select one result and add it. Add it again and verify that the existing record is skipped. The result must come from the current search, which expires after 30 minutes. The import does not use a research brief.
3. **Signals.** Research an imported or manually added lead with a recent dated public company update. Open **Prospects → Hot leads** and the lead’s brief. Open the signal source and review the date, the priority explanation and the opener. A lead with no supported recent update should show **No recent signal** and receive no signal points.
4. **Feedback.** On a campaign lead card, choose **Wrong role** and select **Not a fit**. The lead leaves the call list and appears under the **Not a fit** filter. Open its detail, review the saved reason, and use **Return to call list** to restore it if needed. Mark another lead **Responded**, then **Meeting booked**. The next web-discovery batch and research brief include the campaign’s rejection patterns as guidance.
5. **Pilots.** With a fresh account, add two leads. Exclude one as **Not a fit** and mark the other **Responded**, then **Meeting booked**. Open **Pilot results** and look for 2 delivered, 1 qualified, 1 reply and 1 meeting. With the platform owner account, open **Owner Dashboard → Pilot results** and compare the same account. A regular user should receive 404 from `/api/admin/pilots`.

Pilot totals use the first seven days after account creation for admins and the first seven days after signup for members viewing their assigned leads. Delivery uses retained prospect records. Qualification uses the last recorded outcome in the pilot window. Replies include the manually recorded Responded and Interested outcomes. Meetings include manually recorded Meeting booked outcomes and active bookings, deduplicated by prospect where linked. Simulated sends, simulated replies and demo calendar actions do not count. The screen displays metrics for review and has no guarantee threshold, payment or refund action.
