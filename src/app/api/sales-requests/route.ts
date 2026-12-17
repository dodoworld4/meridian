import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { guard } from "@/lib/rate-limit";
import { isPrimaryOwner } from "@/lib/owner";
import { getSessionUser, unauthorized } from "@/lib/auth";

const input = z.object({ name:z.string().trim().min(2).max(100), email:z.email().max(200), company:z.string().trim().min(2).max(150), teamSize:z.number().int().min(1).max(100000), message:z.string().trim().min(10).max(2000) });
export async function POST(req:NextRequest) {
  const blocked=guard(req,{name:"sales-request",max:4,windowMs:3600000}); if(blocked)return blocked;
  const body=input.safeParse(await req.json().catch(()=>null));
  if(!body.success)return NextResponse.json({error:"Complete the contact sales form."},{status:400});
  const request=await db.salesRequest.create({data:body.data});
  return NextResponse.json({id:request.id},{status:201});
}
export async function GET(req:NextRequest) {
  const user=await getSessionUser(req); if(!user)return unauthorized();
  if(!isPrimaryOwner(user))return NextResponse.json({error:"Not found"},{status:404});
  const requests=await db.salesRequest.findMany({orderBy:{createdAt:"desc"},take:500});
  return NextResponse.json({requests});
}
