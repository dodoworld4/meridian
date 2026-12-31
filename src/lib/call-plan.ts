import type { ResearchBrief } from "./types";
import type { ProspectDto } from "./client-api";

export function callPlan(person: Pick<ProspectDto,"name"|"sellerOffer">, brief: ResearchBrief) {
  const offer = brief.playbookOffer?.trim() || person.sellerOffer?.trim();
  const first = person.name.trim().split(/\s+/)[0];
  const greeting = first ? "Hi " + first + "." : "Hello.";
  const openerIndex = brief.callOpeners.findIndex((o,i) => o.text.trim() &&
    brief.claimCitations?.["callOpeners."+i]?.some(c=>c.sourceUrls.length));
  const opener = openerIndex >= 0 ? brief.callOpeners[openerIndex].text :
    offer ? greeting + " " + offer + " Is this something you look after?" :
    greeting + " Could I ask how your team handles this today?";
  const questionIndex = brief.questionsToAsk?.findIndex(q=>q.trim() && !opener.includes(q) &&
    !/priorit(y|ies|izing) this quarter/i.test(q)) ?? -1;
  const question = questionIndex >= 0 ? brief.questionsToAsk![questionIndex] :
    "What would you want to improve about your current approach?";
  const approved = brief.approvedReply;
  const replies = brief.objections.map((o,i)=>({...o,index:i}))
    .filter(o=>o.objection.trim() && o.response.trim() && o.objection.toLowerCase()!==approved?.objection.toLowerCase()).slice(0,2);
  if(approved) replies.unshift({...approved,index:-1});
  const meetingAsk = brief.meetingAsk?.trim() || "Would you have 15 minutes next week to compare your current approach with what we discussed?";
  return {offer,opener,openerIndex,question,questionIndex,replies,meetingAsk};
}
