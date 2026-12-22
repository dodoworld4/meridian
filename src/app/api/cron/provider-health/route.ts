import { checkProviders } from "@/lib/provider-health";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await checkProviders();
  return Response.json(result, { status: result.failed.length ? 503 : 200 });
}
