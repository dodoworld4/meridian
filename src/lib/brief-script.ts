import type { LeadSignal } from "@/lib/campaign-intelligence";
import { recentLeadSignal, relevantHeadline } from "@/lib/campaign-intelligence";
import type { ResearchBrief } from "@/lib/types";

/* Deterministic call-script assembly for the research brief.

   Rules enforced here:
   - Never invent facts, names, posts or signals. Every line is either
     researched data (signal headline, brief fields the research run produced),
     or seller-side speech scaffolding the rep fills in ([your name],
     [your company], [your number]).
   - With no signal, the script is written around the prospect's role.
   - Sentences stay short and spoken, so they read naturally out loud. */

const NO_SIGNAL_PREFIX = /^no (verified|recent)/i;

const FALLBACK_QUESTIONS = [
  "What is your team focused on this quarter?",
  "How are you handling that today?",
  "What would make a change worthwhile?",
];

const PROCESS_OBJECTION_PATTERN = /already|process|current|using|in place|switch|tool|vendor/i;
const EMAIL_OBJECTION_PATTERN = /email|send me|send over|mail/i;

export function firstName(name: string): string {
  const token = name.trim().split(/\s+/)[0];
  return token || name.trim() || "there";
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** True when the brief field is a real assessment rather than a "no signal" placeholder. */
export function hasAssessment(value: string | undefined | null): boolean {
  return Boolean(value && !NO_SIGNAL_PREFIX.test(value));
}

/** Validated signal younger than 120 days, from the prospect row or the brief. */
export function resolveSignal(brief: ResearchBrief | null, recentSignal: unknown, person?: {name:string;company:string|null}): LeadSignal | null {
  return [recentLeadSignal(recentSignal),recentLeadSignal(brief?.recentSignal)].find(
    signal=>signal && (!person || relevantHeadline(signal.headline,person))
  ) ?? null;
}

export function formatDay(iso: string): string {
  const time = Date.parse(`${iso}T00:00:00Z`);
  if (!Number.isFinite(time)) return "";
  return new Date(time).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** The first speakable clause of a headline, for scripts where the full line is too long. */
function firstClause(headline: string, max = 90): string {
  const clause = headline.split(/[.;!?\u2014\u2013]|\s-\s/)[0].trim() || headline.trim();
  if (clause.length <= max) return clause;
  return `${clause.slice(0, max - 1).replace(/\s+\S*$/, "")}\u2026`;
}

export type ScriptInput = {
  name: string;
  title: string | null;
  company: string | null;
  email: string | null;
  brief: ResearchBrief | null;
  signal: LeadSignal | null;
};

export type CallScript = {
  opener: string;
  reason: string;
  questions: string[];
  processReply: string;
  emailReply: string;
  closing: string;
  fromSignal: boolean;
};

function objectionReply(brief: ResearchBrief | null, pattern: RegExp): string {
  for (const entry of Array.isArray(brief?.objections) ? brief.objections : []) {
    const objection = text(entry?.objection);
    const response = text(entry?.response);
    if (objection && response && pattern.test(objection)) return response;
  }
  return "";
}

export function buildCallScript(input: ScriptInput): CallScript {
  const brief = input.brief;
  const first = firstName(input.name);
  const role = input.title ? `roles like yours — ${input.title}` : "roles like yours";
  const companyPhrase = input.company ? ` at companies like ${input.company}` : "";

  const openerFromBrief = (Array.isArray(brief?.callOpeners) ? brief.callOpeners : [])
    .map((opener) => text(opener?.text))
    .find(Boolean);

  const hook = text(brief?.intentHook);
  const whyNow = text(brief?.whyCallNow);

  let reason: string;
  if (input.signal) {
    reason = `The reason I'm calling: ${firstClause(input.signal.headline)} — I saw that ${formatDay(input.signal.date)}.`;
  } else if (hook && hasAssessment(hook)) {
    reason = `The reason I'm calling: ${hook}`;
  } else if (whyNow && hasAssessment(whyNow)) {
    reason = `The reason I'm calling: ${whyNow}`;
  } else {
    reason = `The reason I'm calling: I work with people in ${role}${companyPhrase}, and I wanted to hear what your team is focused on this quarter.`;
  }

  const questions = (Array.isArray(brief?.questionsToAsk) ? brief.questionsToAsk : [])
    .map((question) => text(question))
    .filter(Boolean)
    .slice(0, 3);
  while (questions.length < 3) questions.push(FALLBACK_QUESTIONS[questions.length]);

  const emailReplyFallback = input.email
    ? `Happy to. I'll send a short note today — one paragraph, same reason I called. If it's not useful, just ignore it. Is ${input.email} still the best address?`
    : "Happy to. I'll send a short note today — one paragraph, same reason I called. If it's not useful, just ignore it. What's the best email for you?";

  return {
    opener: openerFromBrief || `Hi ${first}, this is [your name] from [your company]. Do you have a quick minute? I'll be brief.`,
    reason,
    questions,
    processReply:
      objectionReply(brief, PROCESS_OBJECTION_PATTERN) ||
      "That's fair — most teams have something in place. I'm not asking you to change anything today. Could I send you a short note on how we're different, and you can decide if it's worth ten minutes?",
    emailReply: objectionReply(brief, EMAIL_OBJECTION_PATTERN) || emailReplyFallback,
    closing: text(brief?.meetingAsk) || `Thanks for your time, ${first}. I'll send over a short follow-up email — if it's useful, reply and we'll take it from there.`,
    fromSignal: Boolean(input.signal),
  };
}

/** Plain-text version for the clipboard. */
export function scriptToText(script: CallScript, name: string, title: string | null, company: string | null): string {
  const who = [name, title, company].filter(Boolean).join(", ");
  return [
    `Call script — ${who}`,
    "",
    "Opener",
    script.opener,
    "",
    "Reason for calling",
    script.reason,
    "",
    "Questions to ask",
    script.questions.map((question, index) => `${index + 1}. ${question}`).join("\n"),
    "",
    'If they say "we already have a process"',
    script.processReply,
    "",
    'If they say "send me an email"',
    script.emailReply,
    "",
    "Closing",
    script.closing,
  ].join("\n");
}

export function buildVoicemailLine(input: ScriptInput): string {
  const about = input.signal
    ? `I'm calling about ${firstClause(input.signal.headline)}`
    : "I'm calling about your team's priorities this quarter";
  return `Hi ${firstName(input.name)}, it's [your name] from [your company]. ${about}. I'll try you again later this week, or call me back on [your number]. Thanks.`;
}

export function buildGatekeeperLine(input: ScriptInput): string {
  const title = input.title ? `, ${input.title}` : "";
  const company = input.company ? ` at ${input.company}` : "";
  return `Hi — I'm hoping you can point me in the right direction. I'm looking for ${input.name.trim()}${title}${company}. Could you put me through, or tell me the best time to catch them?`;
}

export const CALL_RESULT_LABELS: Record<string, string> = {
  connected: "Connected",
  no_answer: "No answer",
  voicemail: "Voicemail",
  follow_up: "Call later",
};
