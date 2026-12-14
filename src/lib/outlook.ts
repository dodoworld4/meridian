import { db } from "@/lib/db";
import { decryptSecret, encryptSecret } from "@/lib/crypto";

export const microsoftOAuth = "https://login.microsoftonline.com/common/oauth2/v2.0";
export const outlookScope = "offline_access https://graph.microsoft.com/User.Read https://graph.microsoft.com/Mail.Send";
const graph = "https://graph.microsoft.com/v1.0";

export function outlookConfig() {
  const { OUTLOOK_CLIENT_ID: clientId, OUTLOOK_CLIENT_SECRET: clientSecret, OUTLOOK_REDIRECT_URI: redirectUri, KEY_ENCRYPTION_SECRET, SESSION_SECRET } = process.env;
  return clientId && clientSecret && redirectUri && (KEY_ENCRYPTION_SECRET || SESSION_SECRET)
    ? { clientId, clientSecret, redirectUri }
    : null;
}

export class OutlookError extends Error {
  constructor(message: string, readonly uncertain = false) {
    super(message);
  }
}

export async function exchangeOutlookToken(grant: Record<string, string>) {
  const config = outlookConfig();
  if (!config) throw new OutlookError("Outlook is not configured.");
  const response = await fetch(`${microsoftOAuth}/token`, {
    method: "POST",
    body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, ...grant }),
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new OutlookError("Microsoft could not authorize this request. Reconnect Outlook in Integrations.");
  const token = await response.json() as { access_token?: string; refresh_token?: string };
  if (!token.access_token) throw new OutlookError("Microsoft did not supply an access token.");
  return { accessToken: token.access_token, refreshToken: token.refresh_token };
}

export async function getOutlookAddress(accessToken: string) {
  const response = await fetch(`${graph}/me?$select=mail,userPrincipalName`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new OutlookError("Microsoft could not identify this mailbox.");
  const user = await response.json() as { mail?: string; userPrincipalName?: string };
  const email = user.mail || user.userPrincipalName || "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new OutlookError("Microsoft did not return a usable sender address.");
  return email;
}

export async function outlookAccess(userId: string, expectedSender: string) {
  const mailbox = await db.outlookMailbox.findUnique({ where: { userId } });
  const refreshToken = decryptSecret(mailbox?.refreshToken);
  if (!mailbox || !refreshToken || mailbox.email !== expectedSender) {
    throw new OutlookError("The Outlook mailbox changed or was disconnected. Review the sender again.");
  }
  const token = await exchangeOutlookToken({ grant_type: "refresh_token", refresh_token: refreshToken, scope: outlookScope });
  const current = await db.outlookMailbox.updateMany({
    where: { userId, refreshToken: mailbox.refreshToken },
    data: { refreshToken: encryptSecret(token.refreshToken || refreshToken) },
  });
  if (!current.count) throw new OutlookError("The Outlook mailbox changed. Review the sender and try again.");
  return token.accessToken;
}

export async function submitOutlookMail(accessToken: string, recipient: string, subject: string, body: string) {
  let response: Response;
  try {
    response = await fetch(`${graph}/me/sendMail`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        message: {
          subject,
          body: { contentType: "Text", content: body },
          toRecipients: [{ emailAddress: { address: recipient } }],
        },
        saveToSentItems: true,
      }),
    });
  } catch {
    throw new OutlookError("Outlook did not confirm submission. Check Sent Items before sending another copy.", true);
  }
  if (response.status !== 202) {
    if (response.status >= 500 || response.status === 408) throw new OutlookError("Outlook did not confirm submission. Check Sent Items before sending another copy.", true);
    throw new OutlookError(response.status === 429
      ? "Microsoft is limiting sending. Wait before trying again."
      : "Outlook rejected the message. Check the mailbox and recipient before retrying.");
  }
}
