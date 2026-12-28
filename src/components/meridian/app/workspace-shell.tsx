"use client";
import { useEffect, useState, type ReactNode } from "react";
import { BarChart3, Building2, ChevronDown, LayoutDashboard, Plus, PanelLeft, ChevronRight, LogOut, Menu, Search, Settings, ShieldCheck, Target, Users } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { MeridianLogo } from "@/components/meridian/landing/logo";
import type { UserDto } from "@/lib/client-api";
import type { AppRoute } from "./app-view";

const items = [
  ["today","Today","#/app",LayoutDashboard],
  ["campaigns","Campaigns","#/app/campaigns",Target],
  ["prospects","Prospects","#/app/prospects",Users],
  ["accounts","Accounts","#/app/accounts",Building2],
  ["insights","Insights","#/app/insights",BarChart3],
  ["settings","Settings","#/app/settings",Settings],
] as const;
type Usage = { briefsUsed: number; briefLimit: number; plan: string; active: boolean } | null;
export default function WorkspaceShell({route,user,usage,navigate,onLogout,children}: {
  route: AppRoute; user: UserDto; usage: Usage; navigate: (href:string)=>void; onLogout: ()=>void; children: ReactNode;
}) {
  const [compact,setCompact]=useState(false);
  const [mobile,setMobile]=useState(false);
  const [dialog,setDialog]=useState<"search"|"account"|null>(null);
  const [query,setQuery]=useState("");
  const [results,setResults]=useState<{id:string;name:string;company:string|null}[]>([]);
  const [state,setState]=useState<"idle"|"loading"|"ready"|"error">("idle");
  const active=route==="new"||route==="campaign"?"campaigns":route;
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){e.preventDefault();setDialog("search");}};
    window.addEventListener("keydown",key);return ()=>window.removeEventListener("keydown",key);
  },[]);
  useEffect(()=>{
    if(dialog!=="search"||!query.trim())return;
    const c=new AbortController();
    const timer=window.setTimeout(()=>{
      setState("loading");
      fetch("/api/prospects/workspace?"+new URLSearchParams({q:query.trim(),includeClosed:"true"}),{signal:c.signal,cache:"no-store"})
        .then(async r=>{if(!r.ok)throw Error();return r.json() as Promise<{prospects:typeof results}>;})
        .then(d=>{if(!c.signal.aborted){setResults(d.prospects);setState("ready");}})
        .catch(()=>{if(!c.signal.aborted)setState("error");});
    },250);
    return ()=>{clearTimeout(timer);c.abort();};
  },[query,dialog]);
  function close(){setDialog(null);setQuery("");setResults([]);setState("idle");}
  function go(href:string){setMobile(false);close();navigate(href);}
  const current=items.find(([key])=>key===active)?.[1] ?? route;
  const nav=<div className="mw-nav-inner">
    <button className="mw-brand" onClick={()=>go("#/app")} aria-label="Meridian Today"><MeridianLogo size={29} /></button>
    <button className="mw-create" title="New campaign" onClick={()=>go("#/app/new")}><Plus size={18}/><span>New campaign</span></button>
    <nav className="mw-nav" aria-label="Workspace navigation">{items.map(([key,label,href,Icon])=>
      <button key={key} title={label} aria-label={label} className="mw-nav-link" aria-current={active===key?"page":undefined} onClick={()=>go(href)}><Icon size={17} aria-hidden /><span>{label}</span></button>)}</nav>
    <div className="mw-plan">
      <svg viewBox="0 0 200 65" aria-hidden="true">
        {Array.from({length:10},(_,i)=><ellipse key={i} cx="72" cy="87" rx="136" ry={40+i*5} transform={`rotate(${-28+i*4} 80 84)`}/>)}
      </svg>
      <strong>{usage?.plan ?? "Workspace"}</strong>
      {usage && <span>{usage.briefsUsed} briefs used{usage.plan!=="unlimited" && ` of ${usage.briefLimit}`}</span>}
      {usage && usage.plan!=="unlimited" && <progress aria-label="Brief usage" value={usage.briefsUsed} max={Math.max(usage.briefLimit,1)}/>}
    </div>
  </div>;
  const remaining=usage?Math.max(0,usage.briefLimit-usage.briefsUsed):null;
  return <div className="meridian-app meridian-workspace mw-shell" data-compact={compact} data-route={route}>
    <aside className="mw-sidebar">{nav}</aside>
    <div className="mw-main">
      <header className="mw-topbar">
        <Sheet open={mobile} onOpenChange={setMobile}><SheetTrigger asChild><button className="mw-mobile-menu" aria-label="Open workspace navigation"><Menu size={20}/></button></SheetTrigger>
          <SheetContent side="left" className="mw-sheet"><SheetTitle className="sr-only">Workspace navigation</SheetTitle>{nav}</SheetContent>
        </Sheet>
        <div className="mw-path"><button aria-label={compact?"Expand sidebar":"Collapse sidebar"} onClick={()=>setCompact(!compact)}><PanelLeft size={18}/></button>Workspace <ChevronRight size={14}/><strong>{current}</strong></div>
        <button aria-label="Search prospects" className="mw-search" onClick={()=>setDialog("search")}><Search size={17}/><span>Search prospects</span><kbd>Ctrl / ⌘ K</kbd></button>
        <div className="mw-top-actions"><span className="mw-usage">{usage?.plan==="unlimited"?"Unlimited briefs":remaining===null?"Briefs unavailable":remaining+" briefs left"}</span>
          <button className="mw-account" aria-label="Open account menu" onClick={()=>setDialog("account")}><span className="mw-avatar">{(user.name||user.email)[0].toUpperCase()}</span><span className="mw-name">{user.name || user.email}</span><ChevronDown size={14}/></button>
        </div>
      </header>
      <main className="mw-content">{children}</main>
    </div>
    <Dialog open={dialog==="search"} onOpenChange={open=>{if(!open)close();}}>
      <DialogContent className="mw-dialog"><DialogTitle>Search prospects</DialogTitle><DialogDescription>Search by name, role or company.</DialogDescription>
        <input autoFocus className="mw-input" placeholder="Name, role or company" value={query} onChange={e=>{setQuery(e.target.value);setState("loading");}}/>
        <div className="mw-results" aria-live="polite">{!query.trim()?"Enter a search to find a prospect.":state==="loading"?"Searching…":state==="error"?"Search failed. Close and reopen to retry.":!results.length?"No matching prospects.":results.map(r=><button key={r.id} onClick={()=>go("#/app/prospects?open="+encodeURIComponent(r.id))}><strong>{r.name}</strong><span>{r.company}</span></button>)}</div>
      </DialogContent>
    </Dialog>
    <Dialog open={dialog==="account"} onOpenChange={open=>{if(!open)close();}}>
      <DialogContent className="mw-dialog"><DialogTitle>Account</DialogTitle><DialogDescription>{user.email}</DialogDescription>
        <div className="mw-results"><button onClick={()=>go("#/app/settings")}><Settings size={16}/> Settings</button>
          {user.isOwner===true&&user.email.trim().toLowerCase()==="sdgsyash007@gmail.com"&&<a href="/owner"><ShieldCheck size={16}/> Owner Dashboard</a>}
          <button onClick={()=>{close();onLogout();}}><LogOut size={16}/> Log out</button>
        </div>
      </DialogContent>
    </Dialog>
  </div>;
}
