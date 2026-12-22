import { NextRequest, NextResponse } from "next/server";
import { accountForUser } from "@/lib/account";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { db } from "@/lib/db";
import { backupPhone, integrationRequest } from "@/lib/search/contacts";
import { guard } from "@/lib/rate-limit";

export const runtime = "nodejs";

const API = "https://api.apollo.io/api/v1";
const error = (message: string, status: number) => NextResponse.json({ error: message }, { status });
const pending = () => NextResponse.json({ status: "pending" });
const normalize = (name: unknown) => typeof name === "string" ? name.trim().toLowerCase().replace(/\s+/g, " ") : "";

function providerError(status: number, endpoint: string) {
  if (status === 401) return error("Apollo rejected the key. Reconnect it in Integrations.", 502);
  if (status === 403) return error(`Apollo denied ${endpoint}. Check the key’s endpoint access and account eligibility.`, 502);
  if (status === 402) return error("Apollo reports insufficient credits for this lookup.", 502);
  if (status === 429) return error("Apollo is rate limiting requests. Try again shortly.", 429);
  return error(`Apollo returned HTTP ${status} for ${endpoint}.`, 502);
}

type Phone = { type_cd?: string; status_cd?: string; sanitized_number?: string };

function directPhone(rows: Phone[] | undefined) {
  if (!Array.isArray(rows)) return undefined;
  const usable = rows.filter((row) =>
    row?.status_cd === "valid_number" && typeof row.sanitized_number === "string" &&
    /^\+[1-9]\d{6,14}$/.test(row.sanitized_number)
  );
  return (usable.find((row) => row.type_cd === "work_direct") ??
    usable.find((row) => row.type_cd === "mobile"))?.sanitized_number;
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const limited = guard(req, { name: "apollo-phone", max: 24, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;
  const { id } = await params;
  const [membership, prospect] = await Promise.all([
    accountForUser(user.id),
    db.prospect.findUnique({ where: { id }, include: { campaign: { select: { accountId: true } } } }),
  ]);
  if (!prospect || !membership || prospect.campaign.accountId !== membership.account.id || membership.role !== "ADMIN") {
    return error("This action is available to campaign account admins.", 403);
  }
  const personId = prospect.source === "apollo" ? prospect.notes?.match(/^Apollo person ID: ([a-f0-9]{24})\s*$/im)?.[1] : undefined;
  if (prospect.phone) return NextResponse.json({ status: "saved", phone: prospect.phone });

  const key = decryptSecret(user.apolloKey);
  const apollo = async (key: string) => {
    const jobId = `apollo-phone:${id}`;
    const headers = { "X-Api-Key": key, "Content-Type": "application/json", Accept: "application/json" };
    try {
      const job = await db.activityEvent.findUnique({ where: { id: jobId } });
      if (!job) {
        // Reserve the lead before issuing a request that may spend credits.
        const reservation = await db.activityEvent.createMany({
          data: [{ id: jobId, prospectId: id, campaignId: prospect.campaignId, userId: user.id, type: "apollo-phone-request" }],
          skipDuplicates: true,
        });
        if (!reservation.count) return pending();
        const query = new URLSearchParams({ ...(personId ? { id: personId } : { name: prospect.name, organization_name: prospect.company! }), reveal_phone_number: "true", reveal_personal_emails: "false", poll_only: "true" });
        const res = await integrationRequest("apollo", user.id, "contact", `${API}/people/match?${query}`, { method: "POST", headers, signal: AbortSignal.timeout(12_000) });
        if (!res.ok) {
          if ([400, 401, 402, 403, 404, 422, 429].includes(res.status)) {
            await db.activityEvent.deleteMany({ where: { id: jobId } });
          }
          return providerError(res.status, "people/match");
        }
        const result = await res.json();
        if (result.phone_enrichment?.status !== "pending") {
          const immediate = directPhone(result.person?.phone_numbers);
          if (immediate && result.person?.id && (!personId || result.person.id === personId) &&
              normalize(result.person.name) === normalize(prospect.name) &&
              normalize(result.person.organization?.name) === normalize(prospect.company)) {
            const saved = await db.prospect.updateMany({ where: { id, campaignId: prospect.campaignId, name: prospect.name,
              company: prospect.company, OR: [{ phone: null }, { phone: "" }] }, data: { phone: immediate } });
            if (!saved.count) return error("The lead changed. Reload the brief.", 409);
            return NextResponse.json({ status: "saved", phone: immediate });
          }
          await db.activityEvent.deleteMany({ where: { id: jobId } });
          return error("Apollo did not queue a phone lookup. Check direct-dial access and credits, or try a different Apollo lead.", 422);
        }
        if (!result.person?.id || (personId && result.person.id !== personId) || normalize(result.person.name) !== normalize(prospect.name) ||
          normalize(result.person.organization?.name) !== normalize(prospect.company) ||
          typeof result.request_id_str !== "string" || !/^-?\d{1,19}$/.test(result.request_id_str)) {
          return error("Apollo did not confirm the matching person and company. No number was saved.", 502);
        }
        await db.activityEvent.update({
          where: { id: jobId },
          data: { message: JSON.stringify({ personId: result.person.id, requestId: result.request_id_str }) },
        });
        return pending();
      }

      if (job.userId !== user.id) return error("The admin who requested this number must check the result.", 403);
      if (!job.message) return Date.now() - job.createdAt.getTime() < 20_000
        ? pending() : error("Apollo could not confirm the first request. Checking backup sources.", 503);
      const waitForApollo = () => Date.now() - job.createdAt.getTime() < 120_000
        ? pending() : error("Apollo is delayed. Checking backup sources.", 503);
      const saved = JSON.parse(job.message);
      if (!saved.personId || (personId && saved.personId !== personId)) return error("The saved Apollo request no longer matches this lead.", 409);
      if (saved.unavailable) return NextResponse.json({ status: "unavailable" });
      const requestId = saved.requestId;
      if (typeof requestId !== "string" || !/^-?\d{1,19}$/.test(requestId)) return error("Invalid Apollo lookup ID.", 409);

      const res = await integrationRequest("apollo", user.id, "contact", `${API}/webhook_result/${encodeURIComponent(requestId)}`, {
        headers, signal: AbortSignal.timeout(10_000), cache: "no-store",
      });
      const result = await res.json();
      if (!res.ok) {
        if (res.status === 404 && (result.error_code === "result_pending" ||
          result.error_details?.code === "WEBHOOK_RESULT.NOT_FOUND.RESULT_PENDING")) return waitForApollo();
        return providerError(res.status, "webhook_result/show");
      }
      if (result.request_type !== "phone" || result.request_id !== requestId) {
        return error("Apollo returned a result for a different lookup.", 502);
      }
      if (!result.webhook_result && result.webhook_status === "in_progress") return waitForApollo();
      if (!result.webhook_result) return error("Apollo did not return a completed phone result.", 502);
      const match = Array.isArray(result.webhook_result.people)
        ? result.webhook_result.people.find((person: { id?: string } | null) => person?.id === saved.personId)
        : undefined;
      const phone = directPhone(match?.phone_numbers);
      if (!phone) {
        await db.activityEvent.update({ where: { id: jobId }, data: { message: JSON.stringify({ personId: saved.personId, unavailable: true }) } });
        return NextResponse.json({ status: "unavailable" });
      }
      const savedNumber = await db.prospect.updateMany({
        where: { id, campaignId: prospect.campaignId, name: prospect.name, company: prospect.company, notes: prospect.notes, OR: [{ phone: null }, { phone: "" }] },
        data: { phone },
      });
      if (!savedNumber.count) return error("The lead changed during the lookup. Reload the brief to see its current number.", 409);
      return NextResponse.json({ status: "saved", phone });
    } catch {
      return error("The Apollo lookup could not be completed. Check the result again before starting another lookup.", 502);
    }
  };
  if (key && (personId || prospect.company)) {
    const response = await apollo(key);
    if (response.ok && (await response.clone().json()).status !== "unavailable") return response;
    if (response.status === 409 || response.status === 403) return response;
  }
  const backup = await backupPhone(prospect, decryptSecret(user.lushaKey), user.id);
  if (!backup) return NextResponse.json({ status: "unavailable" });
  const saved = await db.prospect.updateMany({ where: { id, campaignId: prospect.campaignId, name: prospect.name,
    company: prospect.company, OR: [{ phone: null }, { phone: "" }] }, data: { phone: backup.phone } });
  if (!saved.count) return error("The lead changed. Reload the brief.", 409);
  return NextResponse.json({ status: "saved", ...backup });
}
