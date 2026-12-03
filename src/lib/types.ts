/* Shared types between backend AI pipeline and frontend */

export interface IcpAnalysis {
  productSummary: string;
  marketSummary: string;
  targetIndustries: string[];
  targetTitles: string[];
  targetRegions: string[];
  companySize: string;
  buyingSignals: string[];
  painPoints: string[];
  pitchAngle: string;
  discoveryQuestions: string[];
  searchQueries: string[];
}

export interface ProspectCandidate {
  name: string;
  title: string;
  company: string;
  location?: string;
  industry?: string;
  companySize?: string;
  website?: string;
  linkedinUrl?: string;
  /** Exact public page where this prospect was identified. */
  sourceUrl?: string;
  email?: string;
  /** Where this email was found publicly (host/URL), e.g. "crunchbase.com" */
  emailSource?: string;
  whyMatch: string;
}

export interface CallOpener {
  type: string;
  text: string;
}

export interface ResearchBrief {
  score: number;
  scoreReasoning: string;
  whyCallNow: string;
  urgency: "high" | "medium" | "low";
  callOpeners: CallOpener[];
  pitchAngle: string;
  icebreakers: string[];
  triggerEvents: string[];
  accountFacts: string[];
  objections: { objection: string; response: string }[];
  emailDraft: { subject: string; body: string };
  linkedinDraft: string;
  bestTimeToCall: string;
  nextSteps: string[];
  /** The single sharpest intent hook found for this specific lead */
  intentHook?: string;
  /** Which personalization angle the email draft took, e.g. "trigger-led" */
  emailStrategy?: string;
}
