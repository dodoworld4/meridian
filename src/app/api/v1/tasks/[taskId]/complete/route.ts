import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {authenticateApiKey,apiUnauthorized} from "@/lib/api-key-auth";
export const runtime="nodejs";
export async function POST(req:NextRequest,{params}:{params:Promise<{taskId:string}>}){
 const auth=await authenticateApiKey(req);if(!auth)return apiUnauthorized();
 const {taskId}=await params;let body:any;try{body=await req.json()}catch{return NextResponse.json({error:"Invalid JSON."},{status:400})}
 if(typeof body.summary!=="string"||!body.summary.trim())return NextResponse.json({error:"A completion summary is required."},{status:400});
 const task=await db.task.findFirst({where:{id:taskId,userId:auth.user.id}});
 if(!task)return NextResponse.json({error:"Task not found."},{status:404});
 const updated=await db.task.update({where:{id:taskId},data:{status:"completed",summary:body.summary.trim().slice(0,3000),completedAt:new Date()}});
 return NextResponse.json({task:updated});
}
