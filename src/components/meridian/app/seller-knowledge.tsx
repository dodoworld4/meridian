"use client";

import { useEffect, useState } from "react";
import { BookOpen, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/client-api";
import { blankSeller, sellerSchema, type SellerProfile } from "@/lib/seller-knowledge";

type Props = {campaignId?:string; offer?:string; pains?:string[]; titles?:string[]};
export default function SellerKnowledge(props:Props){
  if(!props.campaignId)return <Editor {...props}/>;
  return <details className="seller-panel mt-3" key={props.campaignId}>
    <summary><BookOpen size={16}/> Seller knowledge <span>Customise this campaign</span><ChevronDown size={15}/></summary>
    <Editor {...props}/>
  </details>;
}

function Editor({campaignId,offer,pains,titles}:Props){
  const [form,setForm]=useState<SellerProfile>(blankSeller);
  const [override,setOverride]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [website,setWebsite]=useState("");
  const [retry,setRetry]=useState(0);
  const [confirm,setConfirm]=useState(false);
  const seed=JSON.stringify({...blankSeller,offer:offer?.slice(0,350)||"",problem:pains?.join(", ").slice(0,300)||"",audience:titles?.join(", ").slice(0,180)||""});
  useEffect(()=>{
    let active=true;
    api.sellerKnowledge(campaignId).then(r=>{
      if(!active)return;
      setForm(r.profile??JSON.parse(seed));setOverride(r.overridden);setLoaded(true);
    }).catch(()=>{if(active)setError("Could not load seller knowledge.")});
    return ()=>{active=false};
  },[campaignId,seed,retry]);
  if(!loaded)return <div className="p-4 text-sm">{error?<><span role="alert">{error}</span> <button className="underline" onClick={()=>{setError("");setRetry(n=>n+1)}}>Retry</button></>:"Loading seller knowledge…"}</div>;
  function change(key:keyof SellerProfile,value:string|number){
    setForm(old=>({...old,[key]:value}));setMessage("");setError("");setConfirm(false);
  }
  async function save(reset=false){
    setMessage("");setError("");setConfirm(false);
    const parsed=sellerSchema.safeParse(form);
    if(!reset&&!parsed.success){setError("Enter the offer and meeting goal, and complete both objection fields or leave both blank.");return}
    setBusy(true);
    try{
      const r=await api.saveSellerKnowledge(campaignId,reset?null:form);
      setForm(r.profile??JSON.parse(seed));setOverride(r.overridden);
      setMessage("Saved. New research uses this information. Existing playbooks stay as written until refreshed.");
    }catch(e){setError(e instanceof Error?e.message:"Could not save. Try again.")}
    finally{setBusy(false)}
  }
  async function analyze(){
    setBusy(true);setMessage("");setError("");
    try{
      const {icp}=await api.websiteIcp(website.trim());
      setForm(old=>({...old,offer:old.offer||icp.productSummary,problem:old.problem||icp.painPoints.join(", ").slice(0,300),audience:old.audience||icp.targetTitles.join(", ").slice(0,180)}));
      setMessage("Review the suggestions in empty fields before saving. Your existing answers were kept.");
    }catch(e){setError(e instanceof Error?e.message:"Enter your offer manually.")}
    finally{setBusy(false)}
  }
  function field(key:Exclude<keyof SellerProfile,"minutes">,label:string,hint:string,maxLength:number){
    return <label>{label}<textarea rows={2} value={form[key]} maxLength={maxLength} placeholder={hint}
      onChange={e=>change(key,e.target.value)}/></label>
  }
  return <fieldset className="seller-editor" disabled={busy}>
    <legend>{campaignId?(override?"Campaign override":"Workspace default"):"Seller knowledge base"}</legend>
    <p>{campaignId?"Saving here creates a separate profile for this campaign.":"This is the default for campaigns without an override."} Reps see the guidance in their playbooks. Only add information approved for outreach.</p>
    <div className="seller-import">
      <label>Company website<input type="url" value={website} onChange={e=>setWebsite(e.target.value)} placeholder="https://example.com"/></label>
      <Button variant="outline" type="button" disabled={!website.trim()} onClick={analyze}>Suggest from website</Button>
    </div>
    <div className="seller-grid">
      {field("offer","What you sell *","We compare group health plans for growing teams.",350)}
      {field("audience","Ideal buyers","HR leaders at companies with 200 to 1,000 employees",180)}
      {field("problem","Problem you solve","New hires wait weeks for coverage.",300)}
      {field("advantage","How you solve it differently","Compare onboarding terms before renewal.",300)}
      {field("proof","Approved customer example","Only include results you can substantiate.",300)}
      {field("pricing","Pricing guidance","What may a rep quote or promise?",180)}
      {field("objection","Common objection","We already have a broker.",160)}
      {field("response","Approved reply","How does your broker handle mid-year additions?",350)}
      {field("goal","Meeting goal *","compare enrollment terms before your next renewal",180)}
      <label>Meeting length<select value={form.minutes} onChange={e=>change("minutes",Number(e.target.value))}>
        {[10,15,20,30,45,60].map(m=><option key={m} value={m}>{m} minutes</option>)}
      </select></label>
    </div>
    <div className="flex flex-wrap gap-2">
      <Button type="button" onClick={()=>save()}>{busy?"Working…":campaignId?"Save for campaign":"Save seller knowledge"}</Button>
      {(!campaignId||override)&&<Button variant="outline" type="button" onClick={()=>confirm?save(true):setConfirm(true)}>
        {confirm?"Confirm reset":campaignId?"Use workspace default":"Clear workspace profile"}
      </Button>}
      {confirm&&<Button type="button" variant="ghost" onClick={()=>setConfirm(false)}>Cancel</Button>}
    </div>
    {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  </fieldset>;
}
