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
  { name: "Priya Nair", title: "VP Sales", company: "Northwind Logistics", industry: "Logistics", companySize: "200-500", location: "Chicago, US", score: 92, why: "Hiring 4 SDRs this month; new VP started 6 weeks ago — stack review window is open.", hook: "Posted 4 SDR roles in 30 days", time: "Tue–Thu, 9:30–11:00am local" },
  { name: "Marcus Lee", title: "Head of Revenue Operations", company: "Brightpath Software", industry: "SaaS", companySize: "50-200", location: "Austin, US", score: 86, why: "Raised Series B last quarter; job posts mention migrating CRM tooling.", hook: "Series B closed + CRM migration in job posts", time: "Mon–Wed, 2:00–4:00pm local" },
  { name: "Elena Rossi", title: "Director of Sales Development", company: "Cobalt Freight", industry: "Logistics", companySize: "200-500", location: "Rotterdam, NL", score: 78, why: "Opened a second EU office; SDR team doubling.", hook: "New EU office announced", time: "Tue–Thu, 10:00am–12:00pm CET" },
  { name: "Dev Patel", title: "CRO", company: "Lumen Health Tech", industry: "Healthtech", companySize: "50-200", location: "Boston, US", score: 71, why: "New CRO appointed 60 days ago; public complaint about manual lead research.", hook: "New CRO in first 90 days", time: "Wed–Fri, 8:30–10:00am local" },
  { name: "Sofia Alvarez", title: "Sales Manager", company: "Harbor Print Co.", industry: "Manufacturing", companySize: "50-200", location: "Miami, US", score: 58, why: "Steady growth, no strong trigger yet — nurture.", hook: "No strong trigger found", time: "Tue/Thu afternoons" },
];

const brief = (l) => ({
  score: l.score,
  scoreReasoning: `Strong ICP fit with a live buying trigger. ${l.why}`,
  whyCallNow: l.why,
  urgency: l.score >= 85 ? "high" : l.score >= 70 ? "medium" : "low",
  callOpeners: [
    { type: "Trigger-led", text: `Hi ${l.name.split(" ")[0]}, saw ${l.hook.toLowerCase()} at ${l.company} — that usually means reps are drowning in research. Got 30 seconds?` },
    { type: "Pain-led", text: `Most ${l.title}s I speak to say their reps lose half the day on account research. Is that true for your team?` },
  ],
  pitchAngle: `Lead with ${l.hook.toLowerCase()}, tie it to rep time lost on research, close on booked-meeting lift.`,
  icebreakers: [`Congrats on the momentum at ${l.company}.`, `Noticed ${l.hook.toLowerCase()} — how is the team handling the ramp?`],
  triggerEvents: [l.hook],
  accountFacts: [`${l.company} — ${l.industry}, ${l.companySize} employees, ${l.location}`],
  objections: [{ objection: "We already use Apollo.", response: "Great — Meridian sits on top of it. It tells reps who to call, why now, and what to say." }],
  emailDraft: { subject: `${l.company}: ${l.hook}`, body: `Hi ${l.name.split(" ")[0]},\n\nNoticed ${l.hook.toLowerCase()}. Teams at that stage usually lose hours a week to manual research. Meridian ranks your accounts and hands reps the opener.\n\nOpen to a 15-minute look this week?` },
  linkedinDraft: `Hi ${l.name.split(" ")[0]} — saw ${l.hook.toLowerCase()} at ${l.company}. Would love to share how teams cut research time. Open to connect?`,
  bestTimeToCall: l.time,
  nextSteps: ["Call within 48h", "Send email if no answer", "Connect on LinkedIn"],
  intentHook: l.hook,
  emailStrategy: "trigger-led",
});

const tier = (s) => (s >= 85 ? "hot" : s >= 70 ? "warm" : "cold");

const user = await db.user.upsert({
  where: { email },
  update: { isDemo: true, plan: "pro" },
  create: { email, name: "Demo SDR", company: "Meridian Demo", passwordHash: hash(), plan: "pro", isDemo: true },
});

await db.campaign.deleteMany({ where: { userId: user.id, name: "Demo — Logistics & SaaS VPs of Sales" } });
const campaign = await db.campaign.create({
  data: {
    userId: user.id,
    name: "Demo — Logistics & SaaS VPs of Sales",
    brief: "We sell an AI call-prep tool to B2B sales teams of 10-100 reps. ICP: VP Sales / RevOps at logistics and SaaS companies that are hiring SDRs.",
    status: "ready",
    sourceMix: "demo",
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
