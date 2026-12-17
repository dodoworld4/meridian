export type PreviewSource = { title: string; url: string };
type Evidence = { excerpt: string; source: PreviewSource };

export type PreviewPerson = ({ kind: "prospect" | "candidate"; missing?: string[]; name: string; role: string; company: string; fit: string; opener?: string; evidence?: Array<{title:string;url:string;quote:string}> } & Evidence);
export type PreviewResult = { explanation?: string } & (
  | (PreviewPerson & { additional?: PreviewPerson[]; candidates?: PreviewPerson[] })
  | ({ kind: "source" } & Evidence)
  | { kind: "empty" });

export type ResearchHandoff = {
  brief: string;
  result: PreviewResult;
  token: string;
  expiresAt: number;
};

const storageKey = "meridian-research-handoff";

export function readResearchHandoff(): ResearchHandoff | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(storageKey) ?? "null") as ResearchHandoff | null;
    return draft && draft.expiresAt > Date.now() && draft.token && draft.result ? draft : null;
  } catch {
    return null;
  }
}

export function keepResearchHandoff(draft: ResearchHandoff) {
  sessionStorage.setItem(storageKey, JSON.stringify(draft));
}

export function clearResearchHandoff() {
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    // Storage may be unavailable in restricted browser sessions.
  }
}
