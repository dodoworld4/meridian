export const marketingProducts = [
  {
    slug: "prospect-research", title: "Prospect research", short: "Research every lead with public evidence.", icon: "search",
    headline: "Know the person behind the prospect.",
    description: "Run research on a lead in your campaign and review a brief with fit reasoning, relevant signals and links to the public sources behind the findings.",
    points: ["Review a one-page brief for each researched lead", "Inspect source links and distinguish evidence from inference", "Use the findings to prepare your next conversation"],
  },
  {
    slug: "lead-sourcing", title: "Lead sourcing", short: "Bring your own list or discover prospects.", icon: "users",
    headline: "Build a list around your ideal customer.",
    description: "Define your target in a campaign, import a CSV or Excel file, or connect your own Apollo or Lusha key. Web discovery is available for finding additional prospects.",
    points: ["Set roles, industries and regions in your campaign", "Import lists and map your contact fields", "Connect provider keys with access governed by your subscription"],
  },
  {
    slug: "signals-and-prioritization", title: "Signals and prioritization", short: "See which leads deserve attention.", icon: "signal",
    headline: "Find the reason to reach out now.",
    description: "Compare fit and relevant public signals in your workspace. Review the evidence before deciding whether a change at an account warrants outreach.",
    points: ["Review fit scores alongside research context", "Inspect signals such as hiring or expansion when evidence is available", "Track follow-ups and outcomes in Today"],
  },
  {
    slug: "email-drafting", title: "Email drafting", short: "Turn a brief into a first email.", icon: "mail",
    headline: "Start the conversation with context.",
    description: "Open a researched prospect and draft a first email using the brief. Review and edit the message before using your preferred sending workflow.",
    points: ["Draft for one prospect at a time", "Review the evidence beside the draft", "Edit and save your message for follow-up"],
  },
] as const;

export const marketingSolutions = [
  {
    slug: "outbound", title: "Outbound teams", short: "Research and prepare relevant first touches.", icon: "target",
    headline: "Make every outbound touch more informed.",
    description: "Give SDRs a shared workflow for importing leads, reviewing evidence and preparing a first message for the prospects they choose to contact.",
    points: ["Create a campaign around your ideal buyer", "Research leads and inspect supporting sources", "Prepare a personalized draft and track outcomes"],
  },
  {
    slug: "sales-leaders", title: "Sales leaders", short: "Give your team a clearer view of the queue.", icon: "chart",
    headline: "Keep the team focused on the next conversation.",
    description: "Use shared campaigns, assignments and prospect status to coordinate research and outreach across your team on eligible plans.",
    points: ["Review campaign and prospect progress", "Share campaigns and assign leads on team plans", "Use recorded outcomes to organize follow-ups"],
  },
] as const;

export type MarketingEntry = (typeof marketingProducts)[number] | (typeof marketingSolutions)[number];
