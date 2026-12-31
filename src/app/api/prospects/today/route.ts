import { callContext } from "@/lib/seller-knowledge-server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";
import { resolveSignal } from "@/lib/brief-script";
import type { ResearchBrief } from "@/lib/types";
function parseBrief(raw:string|null):ResearchBrief|null { try { return raw ? JSON.parse(raw) : null } catch { return null } }

async function scope(req: NextRequest) {
  const user = await getSessionUser(req);
  const member = user && await accountForUser(user.id);
  if (!member) return null;
  return {
    campaign: { accountId: member.account.id, status: { not: "archived" } },
    ...(member.role === "ADMIN" ? {} : { ownerId: user.id }),
    status: { notIn: ["archived","researching","closed"] },
    OR: [{ outcome: null }, { outcome: { in: ["follow_up_later","interested","responded"] } }],
    AND: [{OR:[{lastCallResult:null},{lastCallResult:{notIn:["wrong_number","do_not_contact"]}}]}],
  };
}

export async function GET(req: NextRequest) {
  const where = await scope(req);
  if (!where) return unauthorized();
  const now = new Date();
  const id = req.nextUrl.searchParams.get("id");
  const headers = { "Cache-Control": "private, no-store" };
  if (id) {
    const record = await db.prospect.findFirst({ where: { ...where, id }, select: {
      callScript: { select: {body:true,version:true} }, campaign: {select:{id:true,accountId:true,name:true,buyerIcp:true,icpJson:true}},
      phone:true,email:true,targetAccountEvidence:true,briefJson:true,recentSignal:true,sourceUrl:true
    }});
    if (!record) return NextResponse.json({error:"Unavailable"}, {status:404});
    return NextResponse.json({...record, campaign:{name:record.campaign.name}, ...await callContext(record.campaign)},{headers});
  }
  const prospects = await db.prospect.findMany({
    where: { ...where, AND: [...where.AND, {OR:[
      { followUpAt:{lte:now} },
      { followUpAt:null, score:{gte:75}, briefPending:false, briefJson:{not:null}, status:{in:["researched","contacted","qualified","ready"]} }
    ]}] },
    select: {campaign:{select:{isSample:true}},id:true,name:true,title:true,company:true,score:true,followUpAt:true,recentSignal:true,briefJson:true},
    orderBy:[{score:"desc"},{id:"asc"}]
  });
  const rows = prospects.flatMap(({briefJson,recentSignal,...p})=>{
    const brief = parseBrief(briefJson);
    if (!p.followUpAt && (!brief || typeof brief !== "object")) return [];
    const signal = resolveSignal(brief,recentSignal,p);
    return [{...p,signal,rank:p.followUpAt?0:signal?1:2}];
  }).sort((a,b)=>a.rank-b.rank || Number(a.followUpAt)-Number(b.followUpAt));
  const sample = await db.campaign.count({where:{accountId:where.campaign.accountId,isSample:true}});
  return NextResponse.json({rows,sample:!!sample},{headers});
}

const edit = z.object({id:z.string().min(1).max(100),body:z.string().trim().min(1).max(6000),version:z.number().int().min(0)});
export async function PUT(req: NextRequest) {
  const where = await scope(req);
  if (!where) return unauthorized();
  const input = edit.safeParse(await req.json().catch(()=>null));
  if (!input.success) return NextResponse.json({error:"Invalid script"},{status:400});
  const {id,body,version}=input.data;
  const saved = await db.$transaction(async tx=>{
    if (!await tx.prospect.findFirst({where:{...where,id},select:{id:true}})) return false;
    const result = version===0
      ? await tx.prospectScript.createMany({data:[{prospectId:id,body}],skipDuplicates:true})
      : await tx.prospectScript.updateMany({where:{prospectId:id,version,prospect:where},data:{body,version:{increment:1}}});
    return result.count===1;
  });
  return saved ? NextResponse.json({body,version:version+1}) : NextResponse.json({error:"Record changed"},{status:409});
}
