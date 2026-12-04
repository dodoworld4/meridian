import { NextRequest, NextResponse } from "next/server";
import { authenticateChatGpt, CHATGPT_SCOPE, connectorOrigin, DISCOVERY_PATH, noStore } from "@/lib/chatgpt-oauth";
import { execute, tools } from "@/lib/meridian-mcp-tools";

const versions = ["2025-11-25", "2025-06-18", "2025-03-26"];
const oauth = { type: "oauth2", scopes: [CHATGPT_SCOPE] };
const readOnlyTools = new Set(["get_context", "list_campaigns", "get_campaign", "list_prospects", "list_tasks"]);
const listedTools = tools.map((tool) => ({
  ...tool,
  annotations: { readOnlyHint: readOnlyTools.has(tool.name), destructiveHint: !readOnlyTools.has(tool.name), openWorldHint: false },
  securitySchemes: [oauth],
  _meta: { securitySchemes: [oauth] },
}));

export function GET() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST", ...noStore } });
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && origin !== connectorOrigin(req) && origin !== "https://chatgpt.com") {
    return new NextResponse(null, { status: 403 });
  }

  const body = await req.text();
  if (body.length > 256_000) return new NextResponse(null, { status: 413 });
  let message;
  try { message = JSON.parse(body); } catch { message = null; }
  const id = typeof message?.id === "string" || typeof message?.id === "number" ? message.id : null;
  const version = req.headers.get("mcp-protocol-version");
  const requestedVersion = message?.params?.protocolVersion;
  const negotiatedVersion = versions.includes(requestedVersion) ? requestedVersion : versions[0];
  const responseVersion = message?.method === "initialize" ? negotiatedVersion : version || versions[0];
  const headers = { ...noStore, "MCP-Protocol-Version": responseVersion };
  const response = (result: unknown) => NextResponse.json({ jsonrpc: "2.0", id, result }, { headers });
  const error = (code: number, text: string, status = 200) => NextResponse.json({
    jsonrpc: "2.0", id, error: { code, message: text },
  }, { status, headers });

  if (version && !versions.includes(version)) return error(-32600, "Unsupported MCP protocol version.", 400);
  if (message?.jsonrpc !== "2.0" || typeof message.method !== "string") {
    return error(-32600, "Invalid JSON-RPC request.", 400);
  }
  if (id === null && message.method.startsWith("notifications/")) {
    return new NextResponse(null, { status: 202, headers });
  }
  if (id === null) return error(-32600, "A request ID is required.", 400);

  switch (message.method) {
    case "initialize": {
      return response({
        protocolVersion: negotiatedVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "Meridian", version: "1.0.0" },
        instructions: "Start with get_context. Use public sources and evidence when researching prospects. Save email drafts for the user to review.",
      });
    }
    case "ping": return response({});
    case "tools/list": return response({ tools: listedTools });
    case "tools/call": {
      const user = await authenticateChatGpt(req);
      if (!user) {
        return NextResponse.json({ error: "Connect your Meridian account to use this tool." }, {
          status: 401,
          headers: {
            ...headers,
            "WWW-Authenticate": `Bearer resource_metadata="${connectorOrigin(req)}${DISCOVERY_PATH}", scope="${CHATGPT_SCOPE}"`,
          },
        });
      }

      const name = message.params?.name;
      const args = message.params?.arguments ?? {};
      if (!listedTools.some((tool) => tool.name === name) || typeof args !== "object" || Array.isArray(args)) {
        return error(-32602, "Invalid tool or arguments.");
      }
      try {
        const data = await execute(user, name, args);
        const structuredContent = Array.isArray(data) ? { items: data } : data;
        return response({ content: [{ type: "text", text: JSON.stringify(data) }], structuredContent });
      } catch (err) {
        const isToolError = err instanceof Error && err.constructor === Error;
        if (!isToolError) console.error("Meridian MCP tool failed", name, err instanceof Error ? err.name : "unknown");
        return response({
          isError: true,
          content: [{ type: "text", text: isToolError ? err.message : "Meridian could not complete this request." }],
        });
      }
    }
    default: return error(-32601, "Method not found.");
  }
}
