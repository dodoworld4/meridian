"use client";

export function WorkflowGuide() {
  return (
    <details className="my-5 rounded-xl border border-line bg-panel p-4">
      <summary className="cursor-pointer text-sm font-semibold text-ink">
        How to use Meridian: add leads → research → review → draft
      </summary>
      <ol className="mt-4 grid gap-4 text-sm md:grid-cols-4">
        {[
          ["1. Add leads", "Create a campaign for your offer and target buyer. Use Add leads to upload a CSV, paste a list, enter a person, or import through your Apollo / Lusha API key."],
          ["2. Run research", "Choose Research on a lead or Research all for the pending list. Each lead researched uses one brief; re-research uses another. Importing alone uses no briefs."],
          ["3. Review the brief", "Open a researched lead. Read the fit reasoning, check the sources and verify uncertain details. A score or signal does not confirm buying intent."],
          ["4. Prepare your email", "Copy the email in the brief, or open Email drafts to generate and edit drafts. Send through your own email tool; Meridian’s demo send only simulates delivery."],
        ].map(([title, text]) => (
          <li key={title}><h3 className="font-semibold text-ink">{title}</h3><p className="mt-2 leading-relaxed text-inkmuted">{text}</p></li>
        ))}
      </ol>
    </details>
  );
}
