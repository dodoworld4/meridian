"use client";

import { useState } from "react";
import { ArrowRight, Check, FileSearch, Mail, Target, Users, ExternalLink } from "lucide-react";

const steps = [
  { title: "Define your buyer", icon: Target, label: "Targeting", description: "Describe what you sell and the people who buy it. Refine roles, regions and company size before searching.", detail: "Sales leaders at UK software companies", rows: ["Role · VP of Sales", "Region · United Kingdom", "Company · B2B software"] },
  { title: "Find the right people", icon: Users, label: "Prospect list", description: "Review named prospects against your brief. Check the role, company and available evidence before adding someone to a campaign.", detail: "Example prospect shortlist", rows: ["Avery Shah · VP of Sales", "Morgan Lee · Head of Revenue", "Elena Park · Sales Director"] },
  { title: "Check the evidence", icon: FileSearch, label: "Research brief", description: "Read the source alongside each finding. Separate observed signals from assumptions and note what needs verification.", detail: "Avery Shah · Northline", rows: ["Signal · Open sales roles", "Source · Company careers page", "Verify · Is the team expanding?"] },
  { title: "Prepare outreach", icon: Mail, label: "Email draft", description: "Use the brief to prepare a relevant first message. Review the draft and send through a connected mailbox when ready.", detail: "To · Avery Shah", rows: ["Subject · Growing your sales team", "Hi Avery, I noticed your team is hiring.", "Review draft before sending"] },
];

export function WorkflowExplorer() {
  const [active, setActive] = useState(0);
  const step = steps[active];
  const Icon = step.icon;
  return (
    <section id="sales-process" className="sales-story" aria-labelledby="sales-story-title">
      <div className="sales-story-heading">
        <p className="story-eyebrow">How Meridian works</p>
        <h2 id="sales-story-title">From buyer brief to first conversation.</h2>
        <p>Follow an example through the sales workflow. Select any step to explore it.</p>
      </div>
      <div className="story-layout">
        <div className="story-steps" aria-label="Sales workflow steps">
          {steps.map(({title, description, icon: StepIcon}, i) => <button key={title} type="button" aria-pressed={active === i} onClick={() => setActive(i)}>
            <span className="story-step-icon"><StepIcon size={19} aria-hidden /></span>
            <span><strong>{String(i + 1).padStart(2, "0")} · {title}</strong>{active === i && <span className="story-description">{description}</span>}</span>
          </button>)}
        </div>
        <div className="story-visual" aria-live="polite">
          <div className="story-diagram" aria-hidden="true">
            {steps.map(({icon: Node}, i) => <span key={i} data-active={i === active}><Node size={20} /></span>)}
          </div>
          <div className="story-window" key={active}>
            <div className="story-window-top"><span><Icon size={16} /> {step.label}</span><span>Example</span></div>
            <h3>{step.detail}</h3>
            <div className="story-rows">{step.rows.map((row, i) => <div key={row}><span className="story-check">{i === 2 ? <ExternalLink size={14} /> : <Check size={14} />}</span>{row}</div>)}</div>
          </div>
          <div className="story-visual-footer"><span>Step {active + 1} of {steps.length}</span><button type="button" onClick={() => setActive((active + 1) % steps.length)}>{active === steps.length - 1 ? "Start over" : "Next step"} <ArrowRight size={16} /></button></div>
        </div>
      </div>
      <a className="story-method" href="/research/method">Explore the research method <ArrowRight size={16} /></a>
    </section>
  );
}
