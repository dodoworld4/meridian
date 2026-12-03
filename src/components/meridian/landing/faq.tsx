import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Rise } from "./fx";
import { Section, SectionHeading } from "./sections";

const FAQS: Array<{ q: string; a: string }> = [
  {
    q: "How is this different from a data provider like Apollo or Lusha?",
    a: "They sell you a firehose of contacts. Meridian is the research brain on top — it sources with a strict rule (only prospects whose email is publicly visible), researches every account for live intent, and writes a different, specific email for every lead. You keep your providers via BYOK; Meridian makes them usable.",
  },
  {
    q: "What does \"publicly visible email\" actually mean?",
    a: "Meridian only accepts a prospect when their email address is published on the open web — directories, press pages, team pages, event speaker lists. Every sourced lead carries the verified address and the exact source site it was found on, so you can always check the trail.",
  },
  {
    q: "Is the free plan really free?",
    a: "Yes. Sign up and you get one active campaign, ten AI-sourced leads per campaign, CSV import and full research briefs on every lead — free forever, no credit card. Upgrade only when your volume outgrows it.",
  },
  {
    q: "How accurate is the AI research?",
    a: "Every brief is grounded in live web results, and the sources are shown. Assumptions are flagged rather than guessed — trigger events are marked for verification before you reach out, so a rep never walks in on a stale claim.",
  },
  {
    q: "What makes the emails different from templates?",
    a: "Six rotating personalization frameworks — trigger-led, pain-mirror, insight-led, peer-proof, question-led and observation. The framework is chosen per lead and the first line always mirrors an observable trigger, so two leads in the same campaign never get the same email.",
  },
  {
    q: "Can I use my existing lead lists?",
    a: "Yes. Upload CSV or Excel and Meridian auto-maps the name and company columns, dedupes the list and runs an enrichment pass on every row before research starts.",
  },
  {
    q: "Can my whole team use it?",
    a: "Yes. Seats scale by plan — 5 on Pro and custom arrangements on Scale. Everyone shares campaigns, briefs and playbooks, so research happens once for the whole team.",
  },
  {
    q: "What happens when I upgrade?",
    a: "Checkout takes about thirty seconds and your new limits unlock instantly. Your campaigns, research and settings carry over untouched — there is nothing to rebuild and no migration step. You can cancel anytime from Settings and keep everything on Free.",
  },
];

function PlusMinusIcon() {
  return (
    <span
      className="relative flex size-6 shrink-0 items-center justify-center rounded-full border border-line2"
      aria-hidden
    >
      <span className="absolute h-px w-2.5 bg-gold" />
      <span className="faq-minus absolute h-2.5 w-px bg-gold transition-transform duration-300" />
    </span>
  );
}

export function Faq({ wrapInSection = true }: { wrapInSection?: boolean }) {
  const content = (
    <Rise>
      <div className="card-float relative mx-auto mt-14 max-w-[820px] rounded-3xl px-6 py-1.5 md:px-9">
        <Accordion type="single" collapsible className="relative z-10 w-full">
          {FAQS.map((f, i) => (
            <AccordionItem key={f.q} value={`faq-${i}`} className="border-line">
              <AccordionTrigger className="[&>svg]:hidden [&[data-state=open]_.faq-minus]:rotate-90 gap-4 py-5 text-left text-[15px] font-medium tracking-[-0.01em] text-ink transition-colors hover:no-underline hover:text-gold md:text-[16px]">
                {f.q}
                <PlusMinusIcon />
              </AccordionTrigger>
              <AccordionContent className="pb-5 text-[14px] leading-relaxed text-inkmuted">
                {f.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </Rise>
  );

  if (!wrapInSection) {
    return content;
  }

  return (
    <Section id="faq">
      <SectionHeading
        eyebrow="FAQ"
        index="13"
        title={
          <>
            Questions, <span className="text-ghost">answered</span>
            <span className="dot-mint">.</span>
          </>
        }
      />
      {content}
    </Section>
  );
}
