import "server-only";
import type { ResearchBrief } from "@/lib/types";

const SAMPLE_NOTE = "Sample lead — a fictional person and company for exploring the workspace. Nothing here was researched or charged.";

function sampleBrief(input: {
  score: number;
  reasoning: string;
  whyNow: string;
  urgency: ResearchBrief["urgency"];
  trigger: string;
  signalHeadline: string;
  signalKind: "funding" | "hiring" | "expansion" | "launch";
  name: string;
  company: string;
  title: string;
}): ResearchBrief {
  const date = new Date().toISOString().slice(0, 10);
  const url = "https://example.com/sample-source";
  return {
    score: input.score,
    scoreReasoning: input.reasoning,
    whyCallNow: input.whyNow,
    urgency: input.urgency,
    callOpeners: [
      { type: "Signal", text: `I saw the sample signal — ${input.signalHeadline.toLowerCase()}. How is that changing your priorities this quarter?` },
      { type: "Role", text: `Most ${input.title.toLowerCase()}s we speak with are reworking their pipeline right now. What is the biggest bottleneck on your side?` },
    ],
    pitchAngle: `Lead with the workflow the sample signal points to, then confirm whether ${input.company} feels the same pressure.`,
    icebreakers: ["Ask what prompted the recent change.", "Ask how the team measures success this quarter."],
    triggerEvents: [input.trigger],
    accountFacts: [`${input.company} is a fictional example account used in the sample workspace.`],
    objections: [{ objection: "We already have a process for this.", response: "Understood — the brief is meant to be a starting point for the conversation, not a verdict." }],
    emailDraft: {
      subject: `Quick question for ${input.name}`,
      body: `Hi ${input.name.split(" ")[0]},\n\nI noticed ${input.signalHeadline.toLowerCase()} at ${input.company}. ${input.whyNow}\n\nWorth a short conversation this week?\n\n— Sample draft`,
    },
    linkedinDraft: `Hi ${input.name.split(" ")[0]} — saw ${input.signalHeadline.toLowerCase()} at ${input.company}. Would love to compare notes on how your team is approaching it.`,
    bestTimeToCall: "Weekday mornings, local time",
    questionsToAsk: ["What changed recently on your team?", "How are you handling this today?", "What would make this a priority this quarter?"],
    nextSteps: ["Confirm the signal is still current.", "Open with the question, not the pitch."],
    recentSignal: { headline: input.signalHeadline, url, date, kind: input.signalKind },
    sources: [{ title: "Sample source (not a real citation)", url, date, snippet: "Sample workspace briefs are illustrative and link to example.com.", host: "example.com" }],
    generationMode: "ai",
  };
}

export const SAMPLE_CAMPAIGN = {
  name: "Sample workspace",
  brief:
    "Sample campaign — we sell usage-based billing software to finance and revenue leaders at B2B SaaS companies (50–500 employees) that recently changed pricing. This workspace is fictional and can be removed in one click.",
};

export function sampleProspects() {
  const rows = [
    {
      name: "Morgan Reyes",
      title: "VP Finance",
      company: "Northwind Labs",
      location: "Austin, US",
      industry: "B2B SaaS",
      companySize: "120",
      score: 92,
      reasoning: "Matches the sample ICP: finance leader at a mid-sized B2B SaaS company with a recent pricing change.",
      whyNow: "A pricing change usually means billing operations are being rebuilt right now.",
      urgency: "high" as const,
      trigger: "Sample signal: moved to usage-based pricing",
      signalHeadline: "Sample signal: moved to usage-based pricing",
      signalKind: "launch" as const,
    },
    {
      name: "Dana Okafor",
      title: "Head of Revenue Operations",
      company: "Harborline",
      location: "Boston, US",
      industry: "B2B SaaS",
      companySize: "210",
      score: 81,
      reasoning: "Revenue operations owns the billing handoff and is hiring for the team in this sample brief.",
      whyNow: "Hiring for billing operations suggests the current process is stretched.",
      urgency: "medium" as const,
      trigger: "Sample signal: hiring a billing operations analyst",
      signalHeadline: "Sample signal: hiring a billing operations analyst",
      signalKind: "hiring" as const,
    },
    {
      name: "Sam Whitfield",
      title: "VP Revenue",
      company: "Fieldstone Cloud",
      location: "London, UK",
      industry: "B2B SaaS",
      companySize: "75",
      score: 68,
      reasoning: "Relevant role and company size; the sample signal is weaker than the top two leads.",
      whyNow: "Recent expansion into a new region may put pressure on invoicing.",
      urgency: "low" as const,
      trigger: "Sample signal: opened a second regional office",
      signalHeadline: "Sample signal: opened a second regional office",
      signalKind: "expansion" as const,
    },
    {
      name: "Alexis Grant",
      title: "Chief Financial Officer",
      company: "Kestrel Systems",
      location: "Toronto, CA",
      industry: "B2B SaaS",
      companySize: "320",
      score: 54,
      reasoning: "Senior finance buyer at the right company size, but no recent sample trigger to prioritise the call.",
      whyNow: "No strong timing signal in the sample data — call after the higher-ranked leads.",
      urgency: "low" as const,
      trigger: "Sample signal: completed a funding round",
      signalHeadline: "Sample signal: completed a funding round",
      signalKind: "funding" as const,
    },
  ];
  return rows.map((row) => {
    const brief = sampleBrief(row);
    return {
      name: row.name,
      title: row.title,
      company: row.company,
      location: row.location,
      industry: row.industry,
      companySize: row.companySize,
      email: null as string | null,
      score: row.score,
      tier: row.score >= 75 ? "hot" : row.score >= 45 ? "warm" : "cold",
      source: "manual",
      status: "researched",
      notes: SAMPLE_NOTE,
      sourceUrl: brief.sources?.[0]?.url ?? null,
      evidence: brief.sources?.[0]?.snippet ?? null,
      recentSignal: brief.recentSignal,
      briefJson: JSON.stringify(brief),
    };
  });
}
