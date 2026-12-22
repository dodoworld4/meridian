import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { isPrimaryOwner } from "@/lib/owner";
const input=z.object({plan:z.enum(["trial","solo","team","scale","enterprise","unlimited"]),expiresAt:z.iso.datetime().nullable(),enterpriseBriefLimit:z.number().int().positive().nullable().optional(),enterpriseCampaignLimit:z.number().int().positive().nullable().optional(),enterpriseSeatLimit:z.number().int().positive().nullable().optional()});
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}) {
 const me=await getSessionUser(req);if(!me)return unauthorized();
 if(!isPrimaryOwner(me))return NextResponse.json({error:"Not found"},{status:404});
 const body=input.safeParse(await req.json().catch(()=>null));if(!body.success)return NextResponse.json({error:"Invalid plan details."},{status:400});
 const {id}=await params;
 if(body.data.plan!=="trial"&&body.data.plan!=="unlimited"&&!body.data.expiresAt)return NextResponse.json({error:"An expiry date is required."},{status:400});
 if(body.data.plan==="enterprise"&&(!body.data.enterpriseBriefLimit||!body.data.enterpriseCampaignLimit||!body.data.enterpriseSeatLimit))return NextResponse.json({error:"Set all Enterprise limits."},{status:400});
 const account=await db.account.update({where:{id},data:{plan:body.data.plan,planExpiresAt:body.data.plan!=="unlimited"&&body.data.expiresAt?new Date(body.data.expiresAt):null,enterpriseBriefLimit:body.data.plan==="enterprise"?body.data.enterpriseBriefLimit:null,enterpriseCampaignLimit:body.data.plan==="enterprise"?body.data.enterpriseCampaignLimit:null,enterpriseSeatLimit:body.data.plan==="enterprise"?body.data.enterpriseSeatLimit:null}});
 return NextResponse.json({account});
}
