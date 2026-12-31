import type { ResearchBrief } from "@/lib/types";
import { writeResearchBrief } from "@/lib/ai";
import type { ResearchProspectInput } from "./types";
import type { RankedItem } from "./rank";

export type PhaseWriter = (phase: "call" | "details", system: string, input: string) => Promise<string>;

const callInstructions = `Prepare the first, spoken part only. Keep it under 200 words. Return JSON:
{"followUps":{"friction":"probe a specific consequence","covered":"ask about an exception the existing process may already handle","referral":"ask who owns that exact step"},"meetingAsk":"one spoken question with the meeting duration, goal and prospect-specific payoff","score":0,"scoreReasoning":"one sentence","whyCallNow":"one sourced sentence","urgency":"low","pitchAngle":"one specific offer-to-role connection","callOpeners":[{"type":"direct","text":"one natural opener with a cited fact [S1]"}],"questionsToAsk":["one discovery question"],"objections":[{"objection":"likely concern","response":"spoken reply ending in a question"}]}
Write two distinct objection and response pairs. Cite the actual source number, never a placeholder. Do not include drafts, extra openers or account history.`;

const detailInstructions = `Complete the supporting research for the supplied call. Return JSON with these fields only:
{"accountFacts":["2-5 specific sourced company facts"],"icebreakers":["two sourced conversation starters"],"bestTimeToCall":"only if supported","nextSteps":["2 concrete follow-ups"],"emailDraft":{"subject":"short subject","body":"60-100 word first email grounded in the offer and verified context, one low-friction ask"},"linkedinDraft":"short connection message","questionsToAsk":["two more discovery questions"],"callOpeners":[{"type":"insight","text":"alternative spoken opener with a sourced fact"}],"objections":[{"objection":"a different concern","response":"spoken reply"}]}
Cite EVERY factual clause using the supplied [S#] identifiers. Omit unavailable facts. Never rewrite the first call or imply a message was sent.`;

export function validPhase(phase: "call" | "details", raw: string) {
  const data = JSON.parse(raw);
  const text = (s: unknown) => typeof s === "string" && !!s.trim();
  if (phase === "details") return Array.isArray(data?.accountFacts) && text(data.emailDraft?.body) &&
    text(data.emailDraft?.subject) && text(data.linkedinDraft) && Array.isArray(data.nextSteps);
  return Number.isFinite(data?.score) && text(data.scoreReasoning) && text(data.pitchAngle) &&
    Array.isArray(data.callOpeners) && text(data.callOpeners[0]?.text) && /\[S\d+\]/i.test(data.callOpeners[0].text) && Array.isArray(data.questionsToAsk) && text(data.questionsToAsk[0]) &&
    Array.isArray(data.objections) && data.objections.some((o: ResearchBrief["objections"][number]) =>
      text(o?.objection) && text(o?.response));
}

// Both passes use the same ordered source IDs and the existing claim validator.
// Only the worker's normal final commit can charge a credit or replace a lead.
export async function progressiveBrief(
  prospect: ResearchProspectInput, seller: string, evidence: RankedItem[],
  write: PhaseWriter, publish: (brief: ResearchBrief) => Promise<void>,
) {
  let rawCall = "";
  const call = await writeResearchBrief(prospect, seller, evidence, async (system, input) => {
    rawCall = await write("call", system.split("Return ONLY valid JSON exactly matching:")[0] + callInstructions, input);
    const fields = JSON.parse(rawCall);
    rawCall = JSON.stringify(Object.fromEntries(["followUps","meetingAsk","score","scoreReasoning","urgency","whyCallNow","pitchAngle",
      "questionsToAsk","callOpeners","objections"].map(key=>[key,fields[key]])));
    return rawCall;
  });
  if (!call.claimCitations?.["callOpeners.0"]?.length || !call.questionsToAsk?.length ||
      !call.objections.some(o=>o.objection && o.response) || !call.pitchAngle) {
    throw new Error("Incomplete sourced call brief");
  }
  const partial: ResearchBrief = {
    ...call, generationMode: "ai", detailStatus: "building",
    emailDraft: { subject: "", body: "" }, linkedinDraft: "", nextSteps: [], bestTimeToCall: "",
  };
  await publish(partial).catch(() => console.warn("research.call_preview_unavailable"));
  try {
    const full = await writeResearchBrief(prospect, seller, evidence, async (system, input) => {
      const extra = JSON.parse(await write("details",
        system.split("Write each objection")[0] + detailInstructions,
        input + "\n\nFIRST CALL (context only, not evidence):\n" + rawCall));
      const first = JSON.parse(rawCall);
      const merged = { ...first };
      for (const key of ["accountFacts","icebreakers","bestTimeToCall","nextSteps","emailDraft","linkedinDraft"])
        merged[key] = extra[key];
      for (const key of ["questionsToAsk","callOpeners","objections"])
        merged[key] = [...first[key], ...(Array.isArray(extra[key]) ? extra[key] : [])];
      return JSON.stringify(merged);
    });
    if (!full.accountFacts.length || !full.nextSteps.length) throw new Error("Supporting evidence unavailable");
    return full;
  } catch {
    console.warn("research.details_unavailable");
    return { ...partial, detailStatus: "unavailable" as const };
  }
}
