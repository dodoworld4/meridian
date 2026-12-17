"use client";

import { useState } from "react";
import { ArrowRight, BriefcaseBusiness, Globe2, Layers3 } from "lucide-react";

const examples = [
  { title: "Hiring", icon: BriefcaseBusiness, source: "Careers page", signal: "Three new account executive roles are open in London.", check: "Are these new positions or replacements?", opener: "When the new London reps join, how will they practice their first customer calls?" },
  { title: "Expansion", icon: Globe2, source: "Company announcement", signal: "The company plans to open a second distribution center.", check: "Has the team chosen a logistics partner yet?", opener: "How are you planning to keep inventory in sync across both locations?" },
  { title: "New technology", icon: Layers3, source: "Engineering blog", signal: "An engineering team describes moving its first service to the cloud.", check: "One service gives little insight into the rest of the stack.", opener: "What did you learn from the first migration that you’ll carry into the next one?" },
];

export function WorkflowExplorer() {
  const [index, setIndex] = useState(0);
  const example = examples[index];
  return (
    <section id="flow" className="signal-explorer" aria-labelledby="flow-title">
      <div>
        <p className="motion-kicker">Sample research briefs</p>
        <h2 id="flow-title" className="soty-display">What would you ask first?</h2>
        <p>Meridian keeps the source beside each claim. Pick a signal to see what to verify and how it could shape a conversation.</p>
        <div className="signal-options" role="group" aria-label="Choose a sample signal">
          {examples.map(({ title, icon: Icon }, i) => <button type="button" key={title} aria-pressed={index === i} onClick={() => setIndex(i)}><Icon size={16} />{title}</button>)}
        </div>
      </div>
      <div id="command" className="signal-note" aria-live="polite">
        <div key={index} className="tour-scene">
          <h3>{example.source}</h3><p>{example.signal}</p>
          <h3>Verify before outreach</h3><p>{example.check}</p>
          <h3>Call opener</h3><blockquote>{example.opener}</blockquote>
        </div>
        <a href="/research/method">How we research prospects <ArrowRight size={16} /></a>
      </div>
    </section>
  );
}
