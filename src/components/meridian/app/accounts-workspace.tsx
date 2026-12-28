"use client";
import { useEffect, useState } from "react";
import { Building2 } from "lucide-react";
type Row={id:string;name:string;title:string|null;company:string|null;watchedAt:string|null};
type Results={prospects:Row[];total:number;pageSize:number};
export default function AccountsWorkspace({navigate}:{navigate:(href:string)=>void}){
  const [watch,setWatch]=useState(false),[page,setPage]=useState(1),[retry,setRetry]=useState(0);
  const [data,setData]=useState<Results|null>(null),[error,setError]=useState(false);
  useEffect(()=>{
    const c=new AbortController();
    fetch("/api/prospects/workspace?"+new URLSearchParams({filter:watch?"watchlist":"all",page:String(page),includeClosed:"true"}),{signal:c.signal,cache:"no-store"})
      .then(async r=>{if(!r.ok)throw Error();return r.json() as Promise<Results>;})
      .then(d=>{if(!c.signal.aborted)setData(d);}).catch(()=>{if(!c.signal.aborted)setError(true);});
    return ()=>c.abort();
  },[watch,page,retry]);
  function reset(){setData(null);setError(false);}
  const groups=new Map<string,Row[]>();
  for(const row of data?.prospects??[]){const key=row.company?.trim()||"Company not provided";groups.set(key,[...(groups.get(key)??[]),row]);}
  return <section className="mw-page"><h1>Accounts</h1><p>Browse companies and watched prospects in your workspace.</p>
    <div className="mw-tabs">{[false,true].map(v=><button key={String(v)} aria-pressed={watch===v} onClick={()=>{if(v===watch)return;reset();setPage(1);setWatch(v);}}>{v?"Watchlist":"All accounts"}</button>)}</div>
    {error?<div role="alert">Could not load accounts. <button onClick={()=>{reset();setRetry(v=>v+1);}}>Retry</button></div>:!data?<p role="status">Loading accounts…</p>:!groups.size?<p>{watch?"No watched prospects yet. Watch a prospect from their brief.":"No accounts yet. Import prospects into a campaign."}</p>:<>
      {[...groups].sort(([a],[b])=>a.localeCompare(b)).map(([company,rows])=><div key={company} className="mw-account-group"><h2><Building2 size={17}/>{company}</h2>
        {rows.map(r=><button key={r.id} onClick={()=>navigate("#/app/prospects?open="+encodeURIComponent(r.id))}>{r.name}<span>{r.title}{r.watchedAt?" · Watching":""}</span></button>)}</div>)}
      <div className="mw-pagination"><button disabled={page===1} onClick={()=>{reset();setPage(p=>p-1);}}>Previous</button>Page {page}<button disabled={page*data.pageSize>=data.total} onClick={()=>{reset();setPage(p=>p+1);}}>Next</button></div>
    </>}
  </section>;
}
