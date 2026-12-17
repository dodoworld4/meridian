import ReactMarkdown from "react-markdown";

/** Render provider text without HTML, remote images, or executable links. */
export function EvidenceText({ children }: { children: string }) {
  return <div className="break-words text-sm leading-relaxed text-inkmuted [&_p]:my-2 [&_h1]:my-3 [&_h1]:font-semibold [&_h2]:my-3 [&_h2]:font-semibold [&_h3]:my-2 [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:text-ink">
    <ReactMarkdown skipHtml urlTransform={(value) => {
      try {
        const url = new URL(value);
        return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
      } catch { return ""; }
    }} components={{
      a: ({ href, children }) => href ? <a href={href} target="_blank" rel="noopener noreferrer" className="text-gold underline underline-offset-4">{children}</a> : <span>{children}</span>,
      img: () => null,
    }}>{children}</ReactMarkdown>
  </div>;
}
