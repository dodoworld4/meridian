/**
 * Seeds a demo account with a finished campaign (researched, ranked leads),
 * so demos never depend on live search/LLM calls.
 *   DEMO_EMAIL / DEMO_PASSWORD env vars optional. Safe to re-run (resets the demo campaign).
 */
import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";

const db = new PrismaClient();
const email = (process.env.DEMO_EMAIL || "demo@meridian.app").toLowerCase();
const password = process.env.DEMO_PASSWORD || randomBytes(9).toString("base64url");

const hash = () => {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
};

const leads = [
  { name: "Priya Nair", title: "VP Sales", company: "Northwind Logistics", industry: "Logistics", companySize: "200-500", location: "Chicago, US", score: 92, why: "Hiring four SDRs this month, and a new VP started six weeks ago, so the stack review window is open.", hook: "Hiring four SDRs in 30 days", saw: "you're hiring four SDRs this month", time: "Tue–Thu, 9:30–11:00am local" },
  { name: "Marcus Lee", title: "Head of Revenue Operations", company: "Brightpath Software", industry: "SaaS", companySize: "50-200", location: "Austin, US", score: 86, why: "Closed a Series B last quarter, and job posts mention migrating CRM tooling.", hook: "Series B closed and CRM migration in job posts", saw: "the Series B and the CRM migration in your job posts", time: "Mon–Wed, 2:00–4:00pm local" },
  { name: "Elena Rossi", title: "Director of Sales Development", company: "Cobalt Freight", industry: "Logistics", companySize: "200-500", location: "Rotterdam, NL", score: 78, why: "Opened a second EU office and the SDR team is doubling.", hook: "Second EU office opened", saw: "the new EU office opening", time: "Tue–Thu, 10:00am–12:00pm CET" },
  { name: "Dev Patel", title: "CRO", company: "Lumen Health Tech", industry: "Healthtech", companySize: "50-200", location: "Boston, US", score: 71, why: "A new CRO was appointed 60 days ago and has publicly complained about manual lead research.", hook: "New CRO in first 90 days", saw: "your move into the CRO seat", time: "Wed–Fri, 8:30–10:00am local" },
  { name: "Sofia Alvarez", title: "Sales Manager", company: "Harbor Print Co.", industry: "Manufacturing", companySize: "50-200", location: "Miami, US", score: 58, why: "Steady growth but no strong buying trigger yet, so nurture rather than call now.", hook: "Steady growth, no strong trigger", saw: "the steady growth at the company", time: "Tue/Thu afternoons" },
];

const brief = (l) => {
  const first = l.name.split(" ")[0];
  return {
    score: l.score,
    scoreReasoning: `Good ICP fit. ${l.why}`,
    whyCallNow: l.why,
    urgency: l.score >= 85 ? "high" : l.score >= 70 ? "medium" : "low",
    callOpeners: [
      { type: "Trigger-led", text: `Hi ${first}, I saw ${l.saw}. That usually means reps are drowning in account research. Do you have 30 seconds?` },
      { type: "Pain-led", text: `Most sales leaders I speak to say their reps lose half the day on account research. Is that true for your team?` },
    ],
    pitchAngle: `Start from what changed (${l.hook.toLowerCase()}), tie it to rep time lost on research, and close on more booked meetings.`,
    icebreakers: [`Congrats on the progress at ${l.company}`, `I noticed ${l.saw}. How is the team handling it?`],
    triggerEvents: [l.hook],
    accountFacts: [`${l.company}: ${l.industry}, ${l.companySize} employees, ${l.location}`],
    objections: [{ objection: "We already use Apollo.", response: "Great, Meridian sits on top of it. It tells reps who to call, why now, and what to say." }],
    emailDraft: { subject: `${l.company}: ${l.hook}`, body: `Hi ${first},\n\nI noticed ${l.saw}. Teams at this stage usually lose hours every week to manual research. Meridian ranks your accounts and hands each rep the opener.\n\nOpen to a 15-minute look this week?` },
    linkedinDraft: `Hi ${first}, I noticed ${l.saw}. I'd love to share how teams cut research time. Open to connecting?`,
    bestTimeToCall: l.time,
    nextSteps: ["Call within 48 hours", "Send email if no answer", "Connect on LinkedIn"],
    intentHook: l.hook,
    emailStrategy: "trigger-led",
  };
};

const tier = (s) => (s >= 85 ? "hot" : s >= 70 ? "warm" : "cold");

const user = await db.user.upsert({
  where: { email },
  update: { isDemo: true, plan: "pro", accountRole: "ADMIN" },
  create: { email, name: "Demo SDR", company: "Meridian Demo", passwordHash: hash(), plan: "pro", isDemo: true, accountRole: "ADMIN" },
});

/* Every workspace API resolves the caller through an Account membership.
   Without one, /api/stats and /api/campaigns return 403. */
let account = user.accountId
  ? await db.account.findUnique({ where: { id: user.accountId } })
  : null;
if (!account) {
  account = await db.account.create({
    data: { plan: "unlimited", trialEndsAt: new Date(Date.now() + 3650 * 864e5) },
  });
  await db.user.update({
    where: { id: user.id },
    data: { accountId: account.id, accountRole: "ADMIN" },
  });
}

await db.campaign.deleteMany({ where: { userId: user.id, name: "Demo — Logistics & SaaS VPs of Sales" } });
const campaign = await db.campaign.create({
  data: {
    userId: user.id,
    accountId: account.id,
    name: "Demo — Logistics & SaaS VPs of Sales",
    brief: "We sell an AI call-prep tool to B2B sales teams of 10-100 reps. ICP: VP Sales / RevOps at logistics and SaaS companies that are hiring SDRs.",
    status: "active",
    sourceMix: "ai",
  },
});
for (const l of leads) {
  await db.prospect.create({
    data: {
      campaignId: campaign.id, name: l.name, title: l.title, company: l.company, industry: l.industry,
      companySize: l.companySize, location: l.location, score: l.score, tier: tier(l.score),
      source: "demo", status: "researched", briefJson: JSON.stringify(brief(l)),
    },
  });
}
console.log(`Demo ready.\n  login:    ${email}\n  password: ${process.env.DEMO_PASSWORD ? "(from DEMO_PASSWORD)" : password + "   <- only shown now; set DEMO_PASSWORD to choose your own"}`);
await db.$disconnect();
