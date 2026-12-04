import { NextRequest, NextResponse } from "next/server";
import { authenticateApiKey } from "@/lib/api-key-auth";
import { execute, tools } from "@/lib/meridian-mcp-tools";

export const runtime = "nodejs";
const PROTOCOL_VERSION = "2025-03-26";
function result(id:any,data:any){return NextResponse.json({jsonrpc:"2.0",id,result:data},{headers:{"MCP-Protocol-Version":PROTOCOL_VERSION}})}
function err(id:any,code:number,message:string){return NextResponse.json({jsonrpc:"2.0",id,error:{code,message}},{status:200,headers:{"MCP-Protocol-Version":PROTOCOL_VERSION}})}
export async function GET(){
 return NextResponse.json({name:"Meridian MCP Server",version:"1.0.0",endpoint:"/api/mcp",protocolVersion:PROTOCOL_VERSION,authentication:"Bearer mrk_live_…",instructions:"Connect this endpoint to Claude using your Meridian API key."});
}
export async function POST(req:NextRequest){
 const auth=await authenticateApiKey(req);if(!auth)return NextResponse.json({error:"Unauthorized"}, {status:401});
 let msg:any;try{msg=await req.json()}catch{return NextResponse.json({error:"Invalid JSON-RPC request."},{status:400})}
 if(msg?.jsonrpc!=="2.0"||typeof msg.method!=="string")return err(msg?.id??null,-32600,"Invalid Request");
 if(msg.method==="notifications/initialized"||msg.method.startsWith("notifications/"))return new NextResponse(null,{status:202});
 if(msg.method==="initialize")return result(msg.id,{protocolVersion:PROTOCOL_VERSION,capabilities:{tools:{listChanged:false}},serverInfo:{name:"Meridian",version:"1.0.0"},instructions:"Use get_context first. Research public sources, submit leads with evidence, save briefs and email drafts for human approval. Never send email."});
 if(msg.method==="ping")return result(msg.id,{});
 if(msg.method==="tools/list")return result(msg.id,{tools});
 if(msg.method==="tools/call"){
  const name=msg.params?.name,args=msg.params?.arguments||{};
  try{const data=await execute(auth.user,name,args);return result(msg.id,{content:[{type:"text",text:JSON.stringify(data)}],structuredContent:data,isError:false});}
  catch(e){const message=e instanceof Error?e.message:"Tool execution failed.";return result(msg.id,{content:[{type:"text",text:message}],isError:true});}
 }
 return err(msg.id,-32601,"Method not found");
}
