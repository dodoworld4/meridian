import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { isPrimaryOwner } from "@/lib/owner";
export async function GET(req:NextRequest) {
 const me=await getSessionUser(req);if(!me)return unauthorized();
 if(!isPrimaryOwner(me))return NextResponse.json({error:"Not found"},{status:404});
 const accounts=await db.account.findMany({orderBy:{createdAt:"desc"},take:1000,include:{users:{select:{id:true,email:true,name:true,createdAt:true,accountRole:true}},usage:{orderBy:{month:"desc"},take:2},planRequests:{where:{status:"pending"},orderBy:{createdAt:"desc"},take:5}}});
 return NextResponse.json({accounts});
}
