"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { Reveal } from "./ui";

/* FAQ questions carried over from the existing Meridian site.
   Draft answers — verify against product behaviour before launch. */

const faqs = [
  {
    q: "What does “publicly visible email” actually mean?",
<<<<<<< HEAD
    a: "A publicly visible email is one you can find on an accessible source. Review the source and confirm the address is appropriate for your outreach.",
=======
    a: "Meridian only surfaces contact details a person has published themselves — on a company site, a conference page or a professional profile. If an email isn’t publicly listed, Meridian won’t guess it.",
>>>>>>> origin/main
  },
  {
    q: "Can I open a workspace before paid activation?",
    a: "Yes. The trial plan is free and needs no card. You can explore the sample workspace and run your first searches before deciding between Solo and Team.",
  },
  {
    q: "How accurate is the AI research?",
<<<<<<< HEAD
    a: "Review the available source links and verification notes in each brief. Check important details before contacting a prospect.",
  },
  {
    q: "What makes the emails different from templates?",
    a: "Drafts can use the findings in your brief to personalize the opening. Review the evidence and edit the message before sending.",
  },
  {
    q: "Can I use my existing lead lists?",
    a: "Yes. Import a lead list into a campaign, then run research on the leads you want to review.",
=======
    a: "Every statement in a brief carries a link to its source. You’re never asked to trust the model — check the funding announcement, the job post or the news story behind each claim in one click.",
  },
  {
    q: "What makes the emails different from templates?",
    a: "Each draft starts from a real buying signal — a funding round, a leadership change, a hiring spike — and names it. You get a first line grounded in what actually happened, not a mail-merge.",
  },
  {
    q: "Can I use my existing lead lists?",
    a: "Yes. Upload a list and Meridian will research and prioritise it, flagging the accounts with fresh, verifiable signals first.",
>>>>>>> origin/main
  },
  {
    q: "Can my whole team use it?",
    a: "The Team plan shares campaigns, briefs and drafts across your workspace, with roles for managers and reps.",
  },
  {
    q: "Can I work from ChatGPT?",
    a: "Yes — Meridian connects to ChatGPT so you can pull a brief into your chat and keep working where you already are.",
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
    <section id="pricing-faq" className="px-4 py-20">
      <Reveal className="text-center">
        <h2 className="text-[clamp(52px,7.5vw,96px)] font-bold leading-[1.02] tracking-[-0.03em] text-[#101318]">
          Questions?
        </h2>
      </Reveal>

      <Reveal delay={0.12} className="mx-auto mt-12 max-w-3xl">
        <div className="overflow-hidden rounded-[26px] border border-[#dbe4f0] bg-white shadow-[0_0_0_1px_rgba(15,23,42,0.03),0_24px_70px_-28px_rgba(15,23,42,0.22)]">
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
