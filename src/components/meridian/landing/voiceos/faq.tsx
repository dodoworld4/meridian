"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { Reveal } from "./ui";

/* FAQ questions carried over from the existing Meridian site.
   Draft answers, verify against product behaviour before launch. */

const faqs = [
  {
    q: "Why use Meridian if I already use Apollo?",
    a: "Use Meridian when your next job is researching the people on your list before outreach. Bring leads from Apollo using your own API key, then review a brief with fit reasoning, available evidence and a suggested opening. If your current workflow already gives you that context, you may not need another tool. Apollo access depends on your Apollo plan.",
  },
  {
    q: "What do I actually get after researching a lead?",
    a: "A prospect brief with an assessment of fit, relevant findings, available source links and verification notes. Use it to prepare a call or draft an email, then track the lead in a campaign. Missing evidence stays something to verify; it is not a confirmed buying signal.",
  },
  {
    q: "Does Meridian send emails or sync with my CRM?",
    a: "This release prepares drafts and supports campaign exports. Direct Outlook sending and CRM synchronization are not available. Review your draft, then use your existing email or outreach tool to send it.",
  },
  {
    q: "What does “publicly visible email” actually mean?",
    a: "A publicly visible email is one you can find on an accessible source. Review the source and confirm the address is appropriate for your outreach.",
  },
  {
    q: "Can I open a workspace before paid activation?",
    a: "Yes. The trial plan is free and needs no card. You can explore the sample workspace and run your first searches before deciding between Solo, Team and Scale.",
  },
  {
    q: "How accurate is the AI research?",
    a: "Review the available source links and verification notes in each brief. Check important details before contacting a prospect.",
  },
  {
    q: "What makes the emails different from templates?",
    a: "Drafts can use the findings in your brief to personalize the opening. Review the evidence and edit the message before sending.",
  },
  {
    q: "Can I use my existing lead lists?",
    a: "Yes. Import a lead list into a campaign, then run research on the leads you want to review.",
  },
  {
    q: "Can my whole team use it?",
    a: "Team, Scale and Enterprise plans share campaigns, briefs and drafts across your workspace, with roles for managers and reps.",
  },
  {
    q: "Can I work from ChatGPT?",
    a: "Yes, Meridian connects to ChatGPT so you can pull a brief into your chat and keep working where you already are.",
  },
];

function Row({ q, a, open, onClick }: { q: string; a: string; open: boolean; onClick: () => void }) {
  return (
    <div className="border-b border-[#eef1f5] last:border-b-0">
      <button
        onClick={onClick}
        className="flex w-full items-center justify-between gap-6 px-7 py-6 text-left"
      >
        <span className="text-[16.5px] font-medium text-[#101318]">{q}</span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.3 }}
          className="shrink-0 text-[#9aa0a6]"
        >
          <ChevronDown size={18} />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <p className="px-7 pb-6 text-[15.5px] leading-relaxed text-[#6b7280]">
              {a}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function SectionFaq() {
  const [open, setOpen] = useState(0);
  return (
    <section id="pricing-faq" className="px-5 py-16 sm:px-6 sm:py-20">
      <Reveal className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#1d4ed8]">
          FAQ
        </p>
        <h2 className="mt-2.5 text-[clamp(26px,4vw,38px)] font-semibold leading-[1.1] tracking-[-0.025em] text-[#111318]">
          Frequently asked questions
        </h2>
        <p className="mt-2.5 text-[14px] text-[#6b7280]">
          Clear answers on how Meridian researches, scores, and protects your workflow.
        </p>
      </Reveal>

      <Reveal delay={0.08} className="mx-auto mt-10 max-w-3xl">
        <div className="overflow-hidden rounded-xl border border-[#e5e7eb] bg-white">
          {faqs.map((f, i) => (
            <Row
              key={f.q}
              q={f.q}
              a={f.a}
              open={open === i}
              onClick={() => setOpen(open === i ? -1 : i)}
            />
          ))}
        </div>
      </Reveal>
    </section>
  );
}
