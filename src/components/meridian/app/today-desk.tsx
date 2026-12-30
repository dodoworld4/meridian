"use client";

import {useState,useEffect} from "react";
import {ArrowLeft,ArrowUpRight,Clock3,Radio,Target,RefreshCw,Check,FileText} from "lucide-react";
import {parseBrief,type ProspectDto,type UserDto} from "@/lib/client-api";
import {buildCallScript,resolveSignal} from "@/lib/brief-script";
import {safePublicUrl,hostOf} from "@/lib/prospect-view";
import type {LeadSignal} from "@/lib/campaign-intelligence";
import ResearchHandoffCard from "./research-handoff-card";

type Row=Pick<ProspectDto,"id"|"name"|"title"|"company"|"score"|"followUpAt">&{campaign:{isSample:boolean};rank:number;signal:LeadSignal|null};
type Detail=Pick<ProspectDto,"phone"|"email"|"targetAccountEvidence"|"briefJson"|"recentSignal"|"sourceUrl">&{campaign:{name:string};callScript:{body:string;version:number}|null};
const endpoint="/api/prospects/today";
const labels=["Callbacks due","Recent signals","Strong fit"];
const icons=[Clock3,Radio,Target];
const day=(date:string)=>new Date(date+"T00:00:00Z").toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
function reason(p:Row){
  if(p.followUpAt)return "Callback due "+new Date(p.followUpAt).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
  return p.signal?.headline || "Strong fit · No recent signal";
}
function Source({url}:{url?:string|null}){
  const href=safePublicUrl(url);
  return href?<a href={href} target="_blank" rel="noreferrer">{hostOf(href)} <ArrowUpRight size={12}/></a>:null;
}

export default function TodayDesk({navigate,user,refresh}:{navigate:(href:string)=>void;user:UserDto;refresh:()=>void}){
  const [rows,setRows]=useState<Row[]|null>(null);
  const [sample,setSample]=useState(false);
  const [notice,setNotice]=useState("");
  async function toggleSample(){
    if(sample&&!window.confirm("Remove the sample campaign and its fictional prospects?"))return;
    setNotice("Updating sample…");
    try{
      const r=await fetch("/api/sample-workspace",{method:sample?"DELETE":"POST"});
      if(!r.ok)throw Error();
      setNotice("");reload();
    }catch{setNotice("Could not update the sample. Try again.")}
  }
  const [selected,setSelected]=useState("");
  const [retry,setRetry]=useState(0);
  const [failed,setFailed]=useState(false);
  const [drafts,setDrafts]=useState<Record<string,string>>({});
  const [filter,setFilter]=useState(-1);
  useEffect(()=>{
    const c=new AbortController();
    fetch(endpoint,{signal:c.signal,cache:"no-store"}).then(async r=>{
      if(!r.ok)throw Error();
      const result=await r.json();
      if(!c.signal.aborted){setRows(result.rows);setSample(result.sample)}
    }).catch(()=>{if(!c.signal.aborted)setFailed(true)});
    return ()=>c.abort();
  },[retry]);
  const shown=(rows??[]).filter(p=>filter===-1||p.rank===filter);
  const current=shown.find(p=>p.id===selected)??shown[0];
  function reload(){setFailed(false);setRows(null);setRetry(n=>n+1);refresh()}
  return <div className="td">
    <ResearchHandoffCard navigate={navigate}/>
    <header className="td-head"><div><h1>Today</h1><span>{new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})}</span></div>
      <div><button onClick={reload} aria-label="Refresh queue"><RefreshCw size={15}/></button>
      <button onClick={()=>navigate("#/app/prospects")}>All prospects <ArrowUpRight size={15}/></button></div>
    </header>
    {notice&&<p role="status">{notice}</p>}
    {sample&&user.accountRole!=="MEMBER"&&<button onClick={toggleSample}>Remove fictional sample</button>}
    {failed?<div className="td-state" role="alert">Your queue didn’t load. <button onClick={reload}>Try again</button></div>
    :!rows?<div className="td-state" role="status">Checking callbacks and recent signals…</div>
    :!rows.length?<div className="td-state"><Target size={28}/><h2>No calls in your queue</h2>
      {!sample&&user.accountRole!=="MEMBER"&&<button onClick={toggleSample}>Explore fictional sample leads</button>}
      <p>Due callbacks and researched prospects scoring 75 or higher appear here.</p>
      <button className="td-primary" onClick={()=>navigate("#/app/prospects")}>Review prospects</button>
      {user.accountRole!=="MEMBER"&&<button onClick={()=>navigate("#/app/new")}>Create a campaign</button>}</div>
    :<div className="td-grid" data-detail={!!selected}>
      <aside className="td-list" aria-label="Priority queue">
        <div className="td-controls"><strong>Priority queue · {shown.length}</strong>
          <select aria-label="Filter queue" value={filter} onChange={e=>{setFilter(Number(e.target.value));setSelected("")}}>
            <option value={-1}>All leads</option>{labels.map((l,i)=><option key={l} value={i}>{l}</option>)}
          </select></div>
        {!shown.length&&<p className="td-state">No leads here. Select All leads to return.</p>}
        {labels.map((label,i)=>{
          const group=shown.filter(p=>p.rank===i),Icon=icons[i];
          return group.length?<section key={label}><h2><Icon size={14}/>{label}<span>{group.length}</span></h2>
            {group.map(p=><button key={p.id} aria-current={p.id===current?.id?"true":undefined} onClick={()=>{setSelected(p.id);if(window.innerWidth<900)window.scrollTo(0,0)}}>
              <strong>{p.name}{p.campaign.isSample?" · Sample":""}</strong><span>{[p.title,p.company].filter(Boolean).join(" · ")||"Role and company unavailable"}</span><small>{reason(p)}</small>
            </button>)}</section>:null;
        })}
      </aside>
      {current&&<div className="td-pane" key={current.id}>
        <button className="td-back" onClick={()=>setSelected("")}><ArrowLeft size={15}/> Back to queue</button>
        <Brief row={current} user={user} draft={drafts[current.id]} edit={v=>setDrafts(d=>({...d,[current.id]:v}))} open={()=>navigate("#/app/prospects?open="+encodeURIComponent(current.id)+"&from=today")}/>
      </div>}
    </div>}
  </div>
}

function Brief({row,user,draft,edit,open}:{row:Row;user:UserDto;draft?:string;edit:(s:string)=>void;open:()=>void}){
  const [data,setData]=useState<Detail|null>(null);
  const [retry,setRetry]=useState(0);
  const [error,setError]=useState(false);
  const [status,setStatus]=useState("");
  useEffect(()=>{
    const c=new AbortController();
    fetch(endpoint+"?id="+encodeURIComponent(row.id),{signal:c.signal,cache:"no-store"}).then(async r=>{
      if(!r.ok)throw Error();
      const record=await r.json();
      if(!c.signal.aborted)setData(record);
    }).catch(()=>{if(!c.signal.aborted)setError(true)});
    return ()=>c.abort();
  },[row.id,retry]);
  if(error)return <div role="alert">Brief unavailable. <button onClick={()=>{setError(false);setRetry(n=>n+1)}}>Retry</button></div>;
  if(!data)return <p role="status">Opening {row.name}’s brief…</p>;
  const b=parseBrief(data.briefJson),signal=resolveSignal(b,data.recentSignal);
  const script=buildCallScript({...row,email:data.email,signal,brief:b});
  const sources=new Set((Array.isArray(b?.sources)?b.sources:[]).map(s=>safePublicUrl(s?.url)).filter(Boolean));
  function cite(key:string){
    const list=b?.claimCitations?.[key];
    return (Array.isArray(list)?list:[]).flatMap(c=>Array.isArray(c?.sourceUrls)?c.sourceUrls:[]).map(safePublicUrl).find(url=>url&&sources.has(url));
  }
  const facts=(Array.isArray(b?.accountFacts)?b.accountFacts:[]).map((text,i)=>({text,url:cite("accountFacts."+i)})).filter(f=>typeof f.text==="string"&&f.url).slice(0,4);
  const fit=cite("scoreReasoning");
  const intro="Hi "+row.name.split(" ")[0]+", this is "+(user.name||"[your name]")+(user.company?" from "+user.company:"")+". Do you have a minute?";
  const initial=[intro,row.followUpAt?"I’m following up on our scheduled call.":signal?script.reason:"I wanted to understand your priorities this quarter.",script.questions[0],"Would it make sense to explore this in a short follow-up?"].join("\n\n");
  const saved=data.callScript?.body??initial;
  const value=draft??saved;
  const version=data.callScript?.version??0;
  async function save(){
    setStatus("Saving…");
    try{
      const res=await fetch(endpoint,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:row.id,body:value,version})});
      if(res.status===409){setStatus("Changed elsewhere. Copy your edits and refresh the queue.");return}
      if(!res.ok)throw Error();
      const record=await res.json();
      setData(d=>d&&({...d,callScript:record}));edit(record.body);setStatus("Saved");
    }catch{setStatus("Save failed. Try again.")}
  }
  return <article>
    <div className="td-meta"><span>{data.campaign.name}</span><button onClick={open}>Open record <ArrowUpRight size={14}/></button></div>
    <h2>{row.name}</h2><p>{[row.title,row.company].filter(Boolean).join(" · ")} <Source url={data.sourceUrl}/></p>
    <div className="td-contact">{(["phone","email"] as const).map(k=>{
      const contact=data.targetAccountEvidence?.[k],verified=contact?.value===data[k]&&contact?.verification==="verified"&&safePublicUrl(contact.url);
      return data[k]?<span key={k}>{data[k]} {verified?<><Check size={13}/> Verified <Source url={verified}/></>:<em>Unverified</em>}</span>:null;
    })}{!data.phone&&!data.email&&"No contact details saved. Add them in the prospect record."}</div>
    <section><h3>Why this prospect</h3>
      <p>{b?"Fit score "+row.score+"/100":"No saved research yet."} {fit&&typeof b?.scoreReasoning==="string"?<>{b.scoreReasoning} <Source url={fit}/></>:"ICP criteria need confirmation."}</p>
      {row.followUpAt&&<button onClick={open}>{reason(row)} · View activity</button>}
      {signal?<p className="td-now"><strong>{day(signal.date)}</strong> · {signal.headline} <Source url={signal.url}/></p>:<p>No recent sourced signal. Confirm timing on the call.</p>}
    </section>
    <section><h3>About the company</h3>{facts.length?facts.map(f=><p key={f.text}>{f.text} <Source url={f.url}/></p>):<p>No cited company facts yet. Open the record to research this lead.</p>}</section>
    <section><h3>What to say</h3><p><strong>Suggested angle</strong> · {signal?"Ask how the recent "+signal.kind+" affects their priorities.":"Explore their current process before pitching a change."}</p>
      <h4>Possible objections</h4>
      <details><summary>We already have a process</summary><p>{script.processReply}</p></details>
      <details><summary>Send me an email</summary><p>{script.emailReply}</p></details>
      <h4>Questions to ask</h4><ol>{script.questions.map((q,i)=><li key={i}>{q}</li>)}</ol>
    </section>
    <section><h3><FileText size={16}/> Script</h3><p>Opener · Reason · Question · Ask</p>
      <textarea aria-label="Call script" value={value} maxLength={6000} disabled={status==="Saving…"} onChange={e=>{edit(e.target.value);setStatus("")}}/>
      <div className="td-meta"><span role="status">{status||(value!==saved?"Unsaved changes":version?"Saved":"Suggested script")}</span>
      <button className="td-primary" disabled={!value.trim()||status==="Saving…"||!!version&&saved===value} onClick={save}>Save script</button></div>
    </section>
  </article>
}
