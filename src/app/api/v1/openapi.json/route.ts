import { NextResponse } from "next/server";

const buildSpec = (origin: string) => ({
  openapi: "3.1.0",
  info: {
    title: "Meridian Connector API",
    version: "1.0.0",
    description: "Connect ChatGPT to a Meridian workspace. The assistant researches prospects; Meridian stores and organizes them.",
  },
  servers: [{ url: origin }],
  security: [{ BearerAuth: [] }],
  components: {
    securitySchemes: {
      BearerAuth: { type: "http", scheme: "bearer", bearerFormat: "Meridian API key" },
    },
    schemas: {
      Error: { type: "object", properties: { error: { type: "string" }, code: { type: "string" } }, additionalProperties: true },
      CampaignInput: {
        type: "object", required: ["name", "brief"],
        properties: { name: { type: "string", minLength: 1, maxLength: 120 }, brief: { type: "string", minLength: 1 } },
        additionalProperties: false,
      },
      Lead: {
        type: "object", required: ["name", "title", "company", "website", "sourceUrl", "evidence"],
        properties: {
          name: { type: "string" }, title: { type: "string" }, company: { type: "string" },
          website: { type: "string", format: "uri" }, email: { type: "string", format: "email" },
          sourceUrl: { type: "string", format: "uri" }, evidence: { type: "string", minLength: 1 },
        },
        additionalProperties: false,
      },
      LeadBatch: { type: "object", required: ["leads"], properties: { leads: { type: "array", minItems: 1, maxItems: 25, items: { $ref: "#/components/schemas/Lead" } } }, additionalProperties: false },
      ResearchBrief: { type: "object", properties: { summary: { type: "string" }, sources: { type: "array", items: { type: "object", properties: { url: { type: "string", format: "uri" }, evidence: { type: "string" } }, required: ["url", "evidence"] } }, confidence: { type: "string", enum: ["high", "medium", "low"] } }, additionalProperties: true },
      OutreachDraft: { type: "object", required: ["subject", "body"], properties: { subject: { type: "string", minLength: 1 }, body: { type: "string", minLength: 1 } }, additionalProperties: false },
      TaskInput: { type: "object", required: ["title"], properties: { title: { type: "string", maxLength: 180 }, description: { type: "string" }, campaignId: { type: "string" } }, additionalProperties: false },
      TaskCompletion: { type: "object", required: ["summary"], properties: { summary: { type: "string", minLength: 1 } }, additionalProperties: false },
    },
    responses: {
      Unauthorized: { description: "Missing or invalid Meridian API key.", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
      PlanLimit: { description: "Workspace plan limit reached.", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
    },
  },
  paths: {
    "/api/v1/context": { get: { operationId: "getContext", summary: "Get workspace context", description: "Call first. Returns user, plan limits, campaigns and research playbook.", responses: { "200": { description: "Workspace context." }, "401": { $ref: "#/components/responses/Unauthorized" } } } },
    "/api/v1/campaigns": {
      get: { operationId: "listCampaigns", summary: "List campaigns", responses: { "200": { description: "Campaigns." }, "401": { $ref: "#/components/responses/Unauthorized" } } },
      post: { operationId: "createCampaign", summary: "Create campaign", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CampaignInput" } } } }, responses: { "201": { description: "Created." }, "400": { description: "Invalid input." }, "401": { $ref: "#/components/responses/Unauthorized" }, "402": { $ref: "#/components/responses/PlanLimit" } } },
    },
    "/api/v1/campaigns/{campaignId}": { parameters: [{ name: "campaignId", in: "path", required: true, schema: { type: "string" } }], get: { operationId: "getCampaign", summary: "Get campaign", responses: { "200": { description: "Campaign." }, "401": { $ref: "#/components/responses/Unauthorized" }, "404": { description: "Not found." } } } },
    "/api/v1/campaigns/{campaignId}/prospects": {
      parameters: [{ name: "campaignId", in: "path", required: true, schema: { type: "string" } }],
      get: { operationId: "listProspects", summary: "List prospects", responses: { "200": { description: "Prospects." }, "401": { $ref: "#/components/responses/Unauthorized" }, "404": { description: "Not found." } } },
      post: { operationId: "submitProspects", summary: "Submit researched leads", description: "Submit up to 25 leads with source URLs and evidence.", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/LeadBatch" } } } }, responses: { "200": { description: "Accepted and rejected leads." }, "400": { description: "Invalid batch." }, "401": { $ref: "#/components/responses/Unauthorized" }, "402": { $ref: "#/components/responses/PlanLimit" }, "404": { description: "Campaign not found." } } },
    },
    "/api/v1/prospects/{prospectId}/brief": { parameters: [{ name: "prospectId", in: "path", required: true, schema: { type: "string" } }], put: { operationId: "saveProspectBrief", summary: "Save research brief", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ResearchBrief" } } } }, responses: { "200": { description: "Saved." }, "401": { $ref: "#/components/responses/Unauthorized" }, "404": { description: "Not found." } } } },
    "/api/v1/prospects/{prospectId}/outreach": { parameters: [{ name: "prospectId", in: "path", required: true, schema: { type: "string" } }], post: { operationId: "saveOutreachDraft", summary: "Save email draft for human review", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/OutreachDraft" } } } }, responses: { "201": { description: "Draft saved; not sent." }, "401": { $ref: "#/components/responses/Unauthorized" }, "404": { description: "Not found." } } } },
    "/api/v1/tasks": {
      get: { operationId: "listOpenTasks", summary: "List tasks", parameters: [{ name: "status", in: "query", schema: { type: "string", enum: ["open", "completed"] } }], responses: { "200": { description: "Tasks." }, "401": { $ref: "#/components/responses/Unauthorized" } } },
      post: { operationId: "createTask", summary: "Create task", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/TaskInput" } } } }, responses: { "201": { description: "Created." }, "400": { description: "Invalid input." }, "401": { $ref: "#/components/responses/Unauthorized" }, "404": { description: "Campaign not found." } } },
    },
    "/api/v1/tasks/{taskId}/complete": { parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }], post: { operationId: "completeTask", summary: "Complete task", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/TaskCompletion" } } } }, responses: { "200": { description: "Completed." }, "401": { $ref: "#/components/responses/Unauthorized" }, "404": { description: "Not found." } } } },
  },
});

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  return NextResponse.json(buildSpec(origin), { headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } });
}
