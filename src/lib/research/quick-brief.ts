import type { RankedItem } from "./rank";
import type { ResearchProspectInput } from "./types";

/** A limited, source-linked brief for use when model generation is unavailable. */
export function quickBrief(prospect: ResearchProspectInput, evidence: RankedItem[]) {
  const company = (prospect.company || "").trim().toLowerCase();
  const name = (prospect.name || "").trim().toLowerCase();
  const facts = evidence.flatMap((hit, index) => {
    const text = `${hit.title} ${hit.snippet}`.toLowerCase();
    if ((!company || !text.includes(company)) && (!name || !text.includes(name))) return [];
    const title = hit.title.replace(/\[S\d+\]/gi, "").trim().slice(0, 150);
    return title ? [`Source headline: ${title} [S${index + 1}]`] : [];
  }).slice(0, 3);
  const first = prospect.name?.trim().split(/\s+/)[0];
  const greeting = first ? `Hi ${first}` : "Hello";
  const questions = [
    "What is your team prioritizing this quarter?",
    "How are you handling this today?",
    "What would make a change worthwhile?",
  ];
  return JSON.stringify({
    score: 0,
    scoreReasoning: "This preliminary brief uses public search results. Confirm ICP fit and decision-making responsibility before scoring.",
    whyCallNow: "",
    urgency: "low",
    callOpeners: [],
    pitchAngle: "Ask about current priorities before connecting them to your offer.",
    icebreakers: [],
    triggerEvents: [],
    accountFacts: facts,
    objections: [],
    emailDraft: { subject: "A question about your priorities", body: `${greeting}, what is your team prioritizing this quarter? Would a short conversation be useful?` },
    linkedinDraft: `${greeting}, I’d like to connect and learn about your team’s priorities.`,
    bestTimeToCall: "",
    questionsToAsk: questions,
    nextSteps: ["Review the linked sources.", "Confirm the buyer’s role and priorities."],
  });
}
