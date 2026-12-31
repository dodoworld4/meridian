import type { ResearchBrief } from "./types";
import type { ProspectDto } from "./client-api";
import { companyLabel } from "./campaign-intelligence";

type Person = Pick<ProspectDto,"name"|"sellerOffer"|"callContext"|"title"|"company">;
const stock = /how (?:are you|is your team) handling (?:it|this)|how (?:do you|does your team) handle (?:it|this) today|biggest (?:priority|challenge)|what are your (?:priorities|challenges)|what are you focused on|handles this today|your current approach|priorit(?:y|ies|izing) this quarter|what we discussed|what your team is focused on|what would make a change worthwhile/i;

// Legacy research often has a good angle but no structured conversation fields.
// Use only workflow language here, never figures, events or assumed pain.
function conversation(person: Person, brief: ResearchBrief, offer?:string) {
  const account = companyLabel(person.company);
  const where = account ? " at " + account : "";
  const first = person.name.trim().split(/\s+/)[0];
  const hello = first ? "Hi " + first + ", " : "Hello, ";
  const context = offer || brief.pitchAngle || "";
  const course = /course (?:creation|authoring|development)|(?:training|course) videos?|video courses?|e-learning|elearning/i.test(context) && /creat|author|convert|turn|transform|build|produc/i.test(context);
  const video = /\bvideo/i.test(context);
  const policy = /\b(polic(?:y|ies)|manuals?|compliance)\b/i.test(context);
  const benefits = /group (?:health|medical)|employee (?:benefits|health insurance)/i.test(context);
  const role = person.title?.replace(/^(head|director|vp|manager) of /i,"").trim();
  const topic = course ? "training content" : benefits ? "employee coverage" :
    role && role.length < 65 && role !== person.title ? role : "your team’s work";
  const source = policy ? "a policy" : "a training document";
  const output = video ? "a training video" : "a course";
  const intro = course ? "I’m calling about how you update training"+where+". We help teams turn "+source+" into "+output+"." :
    benefits ? "I’m calling about employee coverage"+where+". Is the next plan renewal something you oversee?" :
    offer && offer.length<=200 && !/\d|%/.test(offer) ? "I’m calling about "+topic+where+". "+offer :
    "I’m calling about your role"+where+". Could I ask what takes up most of your team\u2019s time right now?";
  const compliance = /compliance|risk|audit/i.test(person.title || "");
  const leader = /\b(head|director|chief|vp|founder|president)\b/i.test(person.title || "");
  const workflow = course ? (policy ? "policy training" : "course updates") : benefits ? "new hire coverage" : "";
  const question = course && compliance ? "When the rules change, how do you check which version of the training employees saw?" :
    course && leader ? "When "+source+" changes, who signs off on the updated training before it goes out?" :
    benefits && /finance|cfo/i.test(person.title || "") ? "When people join midyear, how do you reconcile coverage changes against the premium invoice?" :
    course ? "When "+source+" changes, how do you get the updated training to employees?" :
    benefits ? "When someone joins mid-year, how long does it take to get them covered?" :
    person.callContext?.question || "Could you walk me through the last time you did that, starting with who was involved?";
  const goal = person.callContext?.goal || (course ? "walk through how "+source+" could become "+output :
    benefits ? "compare new-hire coverage terms before renewal" : "explore one way to reduce that workload"+where);
  const ask = "Would you be open to "+(person.callContext?.minutes || 15)+" minutes next week to "+goal.replace(/^to /i,"").replace(/[.?!]+$/,"")+"?";
  const followUps = {
    friction: course ? "If a revision takes longer than expected, what happens to the people who need that training in the meantime?" :
      benefits ? "If coverage is delayed, who handles questions from the new hire?" :
      "What did that hold up the last time it happened?",
    covered: course ? "Sounds like that works. How do you handle a last-minute change after a course has been approved?" :
      benefits ? "Good to hear. How does that work for someone who starts just after the enrollment cutoff?" :
      "Sounds like that works. Is there a case you still prefer to handle separately?",
    referral: workflow ? "Who looks after "+workflow+where+"?" : "Who would be the right person to ask about that"+where+"?",
  };
  return {opener:hello+intro,question,ask,followUps};
}

export function callPlan(person: Person, brief: ResearchBrief) {
  const offer = brief.playbookOffer?.trim() || person.sellerOffer?.trim();
  const fallback=conversation(person,brief,offer);
  const sources=new Set(brief.sources?.map(s=>s.url));
  const openers=(brief.callOpeners ?? []).map((o,index)=>({...o,index})).filter(o=>o.text.trim() && !stock.test(o.text) &&
    brief.claimCitations?.["callOpeners."+o.index]?.some(c=>c.sourceUrls.some(url=>sources.has(url))));
  const openerIndex = openers[0]?.index ?? -1;
  const opener = openers[0]?.text || fallback.opener;
  const questions = (brief.questionsToAsk ?? []).map((text,index)=>({text,index}))
    .filter(({text})=>text.trim().endsWith("?") && !opener.includes(text) && !stock.test(text));
  // Prefer a question anchored to the seller's workflow over a broad icebreaker.
  const words = ((offer || "")+" "+(brief.pitchAngle || "")).toLowerCase().match(/[a-z]{5,}/g) ?? [];
  const anchors = words.filter(w=>!["their","which","about","teams","could","would","company","helps","using"].includes(w));
  const questionIndex = (questions.find(({text})=>anchors.some(w=>text.toLowerCase().includes(w))) ?? questions[0])?.index ?? -1;
  const question = questionIndex >= 0 ? brief.questionsToAsk![questionIndex] : fallback.question;
  const approved = brief.approvedReply ?? person.callContext?.approvedReply;
  const replies = (brief.objections ?? []).map((o,i)=>({...o,index:i}))
    .filter(o=>o.objection.trim() && o.response.trim() && o.objection.toLowerCase()!==approved?.objection.toLowerCase()).slice(0,2);
  if(approved) replies.unshift({...approved,index:-1});
  const meetingAsk = brief.meetingAsk?.trim() && !stock.test(brief.meetingAsk) ? brief.meetingAsk.trim() : fallback.ask;
  const followUps = fallback.followUps;
  for (const key of ["friction","covered","referral"] as const) {
    const line = brief.followUps?.[key];
    if (typeof line === "string" && line.endsWith("?") && !stock.test(line) && line !== question) followUps[key] = line;
  }
  return {followUps,offer,openers,opener,openerIndex,question,questionIndex,replies,meetingAsk};
}
