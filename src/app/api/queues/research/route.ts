import { handleCallback, send } from "@vercel/queue";
import { BusyJob, failJob, failureMessage, nextDelay, runStep } from "@/lib/research/jobs";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: Request) {
  return handleCallback<{ id: string }>(async ({ id }, metadata) => {
    if (metadata.topicName !== "meridian-research" || typeof id !== "string") return;
    try {
      if (await runStep(id, request.headers)) await send("meridian-research", { id }, { delaySeconds: await nextDelay(id) });
    } catch (error) {
      if (!(error instanceof BusyJob)) console.warn("research.delivery_failed", { attempt: metadata.deliveryCount, error: failureMessage(error) });
      if (error instanceof BusyJob || metadata.deliveryCount < 4) throw error;
      await failJob(id, failureMessage(error));
    }
  }, {
    visibilityTimeoutSeconds: 180,
    retry: (error, meta) => ({ afterSeconds: error instanceof BusyJob ? 45 : Math.min(90, 5 * 2 ** meta.deliveryCount) }),
  })(request);
}
