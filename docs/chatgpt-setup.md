# Connect Meridian to ChatGPT

This guide explains how to create a private Custom GPT that can use the user's own ChatGPT web research alongside their Meridian workspace.

## Before you start

- A Meridian account.
- A Meridian API key created in **Developer settings**.
- Access to create and configure a Custom GPT in ChatGPT.

Treat the API key like a password. Do not paste it into chat messages, share it with teammates, commit it to code or include it in screenshots. If it is exposed, revoke it in Meridian and create a new one.

## 1. Create your Custom GPT

1. Open ChatGPT and go to **Explore GPTs** → **Create**.
2. Open the **Configure** tab.
3. Name it **Meridian Sales Research** (or another name you prefer).
4. Add a short description, for example: "Research and prioritize B2B prospects, save evidence-backed leads and prepare sales call briefs in Meridian."
5. Paste the full contents of `docs/chatgpt-gpt-instructions.md` into the **Instructions** field.

## 2. Add Meridian Actions

1. In the GPT editor, find **Actions** and choose **Create new action**.
2. Import the OpenAPI schema from this URL:

   `https://meridian-meridian-801e.vercel.app/api/v1/openapi.json`

3. Under **Authentication**, choose **API Key**.
4. Set the authentication type to **Bearer** and paste your Meridian API key from **Meridian → Developer settings**.
5. Save the action configuration. ChatGPT should show the Meridian operations, including context, campaigns, prospects, research briefs, outreach drafts and tasks.

If you use a custom Meridian domain, replace the URL above with:

`https://YOUR-MERIDIAN-DOMAIN/api/v1/openapi.json`

The OpenAPI document sets its server URL from the host serving the document, so import it from the same host you want the GPT to call.

## 3. Test the connection safely

1. Start a new chat with your Custom GPT.
2. Ask: **"Connect to my Meridian workspace and summarize my plan, limits and campaigns."**
3. Confirm that it calls `getContext` first and returns your workspace context.
4. Ask it to summarize the ICP for an existing campaign. Confirm the ICP with the assistant before any prospect search.
5. For a low-risk test, ask it to research two prospects that fit the confirmed ICP. Check that each submitted lead has a direct source URL and supporting evidence.
6. Open Meridian and confirm that the accepted prospects appear in the selected campaign.
7. Open a prospect brief and confirm its facts and sources. Ask the GPT to save an email draft, then verify that it appears as a draft awaiting human approval.
8. If there are open dashboard tasks, ask the GPT to list them. Complete a test task only if you are comfortable changing its status.

## Troubleshooting

- **401 Unauthorized:** Check that the key is active, copied completely and configured as Bearer authentication. Revoke and replace an exposed key.
- **Import/schema error:** Re-import the OpenAPI URL. Confirm it returns JSON and that you are importing from the intended Meridian host.
- **Plan limit response:** The assistant must stop and tell you which limit was reached. Upgrade or wait for the plan's reset; do not try to bypass limits.
- **No prospects accepted:** Review each rejection reason. Leads require both a real `sourceUrl` and supporting `evidence`.
- **Missing email:** This is expected when a public source does not explicitly display one. Meridian's assistant must never guess contact details.

## What this connection does

ChatGPT performs web research and helps prepare lead data. Meridian stores and scores accepted prospects, saves research briefs and outreach drafts, and displays campaign activity in the dashboard. Saving an outreach draft does not send it; a person must review and approve it.