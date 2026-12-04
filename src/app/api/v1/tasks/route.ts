import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {authenticateApiKey,apiUnauthorized} from "@/lib/api-key-auth";
export const runtime="nodejs";
export async function GET(req:NextRequest){
 const auth=await authenticateApiKey(req);if(!auth)return apiUnauthorized();
 const status=req.nextUrl.searchParams.get("status")==="open"?"open":undefined;
 const tasks=await db.task.findMany({where:{userId:auth.user.id,...(status?{status}:{})},orderBy:{createdAt:"desc"},take:100});
 return NextResponse.json({tasks});
}
