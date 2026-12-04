import { NextResponse } from "next/server";

const buildSpec = (origin: string) => ({
  openapi: "3.1.0",
  info: {
    title: "Meridian Connector API",
    version: "1.0.0",
    description:
      "Connect a user's ChatGPT assistant to their Meridian workspace. The assistant researches prospects; Meridian stores, scores and organizes them.",
  },
  servers: [{ url: origin, description: "Current Meridian host" }],
  security: [{ BearerAuth: [] }],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "Meridian API key",
        description: "Use the API key created in Meridian Developer settings.",
      },
    },
    schemas: {
      Error: {
        type: "object",
        properties: {
          error: { type: "string" },
          code: { type: "string" },
          message: { type: "string" },
        },
        additionalProperties: true,
      },
      CampaignInput: {
        type: "object",
        required: ["name", "brief"],
        properties: {
          name: { type: "string", minLength: 1, maxLength: 120 },
          brief: { type: "string", minLength: 1, description: "Natural-language ICP, offer, market and targeting brief. Meridian derives the ICP from this brief." },
        },
        additionalProperties: false,
      },
      Lead: {
        type: "object",
        required: ["name", "title", "company", "website", "sourceUrl", "evidence"],
        properties: {
          name: { type: "string", minLength: 1 },
          title: { type: "string", minLength: 1 },
          company: { type: "string", minLength: 1 },
          website: { type: "string", format: "uri" },
          email: { type: "string", format: "email", description: "Optional; include only when explicitly shown on a cited page." },
          sourceUrl: { type: "string", format: "uri", description: "Public source page supporting this lead." },
          evidence: { type: "string", minLength: 1, description: "A short direct quote or precise evidence from sourceUrl." },
        },
        additionalProperties: false,
      },
      LeadBatch: {
        type: "object",
        required: ["leads"],
        properties: {
          leads: {
            type: "array",
            minItems: 1,
            maxItems: 25,
            items: { $ref: "#/components/schemas/Lead" },
          },
        },
        additionalProperties: false,
      },
      ResearchBrief: {
        type: "object",
        description: "Structured research brief for one prospect. Include sourced facts, evidence URLs and clearly labeled inferences.",
        properties: {
          summary: { type: "string" },
          companyOverview: { type: "string" },
          roleRelevance: { type: "string" },
          buyingSignals: { type: "array", items: { type: "object", additionalProperties: true } },
          painPoints: { type: "array", items: { type: "string" } },
          whyNow: { type: "string" },
          recommendedAngle: { type: "string" },
          callOpener: { type: "string" },
          sources: { type: "array", items: { type: "object", properties: { url: { type: "string", format: "uri" }, title: { type: "string" }, evidence: { type: "string" } }, required: ["url", "evidence"], additionalProperties: false } },
          confidence: { type: "string", enum: ["high", "medium", "low"] },
        },
        additionalProperties: true,
      },
      OutreachDraft: {
        type: "object",
        required: ["subject", "body"],
        properties: {
          subject: { type: "string", minLength: 1 },
          body: { type: "string", minLength: 1 },
        },
        additionalProperties: false,
      },
      TaskCompletion: {
        type: "object",
        required: ["summary"],
        properties: { summary: { type: "string", minLength: 1 } },
        additionalProperties: false,
      },
    },
    responses: {
      Unauthorized: {
        description: "Missing or invalid Meridian API key.",
        content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
      },
      PlanLimit: {
        description: "The workspace plan limit has been reached. Stop and tell the user.",
        content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
      },
    },
  },
  paths: {
    "/api/v1/context": {
      get: {
        operationId: "getContext",
        summary: "Get workspace context",
        description: "Fetch the authenticated user, plan limits, campaign summary and research playbook. Call this first.",
        responses: {
          "200": { description: "Workspace context, including user, plan, limits, campaigns and research playbook.", content: { "application/json": { schema: { type: "object", additionalProperties: true } } } },
          "401": { $ref: "#/components/responses/Unauthorized" },
        },
      },
    },
    "/api/v1/campaigns": {
      get: {
        operationId: "listCampaigns",
        summary: "List campaigns",
        description: "List campaigns available in the authenticated Meridian workspace.",
        responses: {
          "200": { description: "Campaign list.", content: { "application/json": { schema: { type: "object", additionalProperties: true } } } },
          "401": { $ref: "#/components/responses/Unauthorized" },
        },
      },
      post: {
        operationId: "createCampaign",
        summary: "Create a campaign",
        description: "Create a campaign from a name and natural-language brief. Meridian derives the ICP from the brief.",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CampaignInput" } } } },
        responses: {
          "201": { description: "Campaign created.", content: { "application/json": { schema: { type: "object", additionalProperties: true } } } },
          "400": { description: "Invalid campaign input." },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "402": { $ref: "#/components/responses/PlanLimit" },
        },
      },
    },
    "/api/v1/campaigns/{campaignId}": {
      parameters: [{ name: "campaignId", in: "path", required: true, schema: { type: "string" }, description: "Meridian campaign ID." }],
      get: {
        operationId: "getCampaign",
        summary: "Get campaign",
        description: "Get one campaign and its derived ideal customer profile.",
        responses: {
          "200": { description: "Campaign and ICP.", content: { "application/json": { schema: { type: "object", additionalProperties: true } } } },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "404": { description: "Campaign not found." },
        },
      },
    },
    "/api/v1/campaigns/{campaignId}/prospects": {
      parameters: [{ name: "campaignId", in: "path", required: true, schema: { type: "string" }, description: "Meridian campaign ID." }],
      get: {
        operationId: "listProspects",
        summary: "List campaign prospects",
        description: "List prospects already stored in the selected campaign.",
        responses: {
          "200": { description: "Prospect list.", content: { "application/json": { schema: { type: "object", additionalProperties: true } } } },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "404": { description: "Campaign not found." },
        },
      },
      post: {
        operationId: "submitProspects",
        summary: "Submit researched leads",
        description: "Submit up to 25 leads. Every lead must include a real sourceUrl and supporting evidence; invalid leads are rejected.",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/LeadBatch" } } } },
        responses: {
          "200": { description: "Accepted count and per-lead rejections.", content: { "application/json": { schema: { type: "object", properties: { accepted: { type: "integer" }, rejected: { type: "array", items: { type: "object", properties: { index: { type: "integer" }, reason: { type: "string" } }, required: ["index", "reason"] } } }, required: ["accepted", "rejected"] } } },
          "400": { description: "Invalid batch or more than 25 leads." },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "402": { $ref: "#/components/responses/PlanLimit" },
          "404": { description: "Campaign not found." },
        },
      },
    },
    "/api/v1/prospects/{prospectId}/brief": {
      parameters: [{ name: "prospectId", in: "path", required: true, schema: { type: "string" }, description: "Meridian prospect ID." }],
      put: {
        operationId: "saveProspectBrief",
        summary: "Save prospect research",
        description: "Save a sourced research brief for a prospect. Separate verified facts from clearly labeled inferences.",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ResearchBrief" } } } },
        responses: {
          "200": { description: "Research brief saved.", content: { "application/json": { schema: { type: "object", additionalProperties: true } } } },
          "400": { description: "Invalid research brief." },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "404": { description: "Prospect not found." },
        },
      },
    },
    "/api/v1/prospects/{prospectId}/outreach": {
      parameters: [{ name: "prospectId", in: "path", required: true, schema: { type: "string" }, description: "Meridian prospect ID." }],
      post: {
        operationId: "saveOutreachDraft",
        summary: "Save outreach draft",
        description: "Save an email draft for human review. Meridian never sends the email.",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/OutreachDraft" } } } },
        responses: {
          "201": { description: "Draft saved and awaiting human approval.", content: { "application/json": { schema: { type: "object", additionalProperties: true } } } },
          "400": { description: "Invalid outreach draft." },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "404": { description: "Prospect not found." },
        },
      },
    },
    "/api/v1/tasks": {
      get: {
        operationId: "listOpenTasks",
        summary: "List tasks",
        description: "List dashboard-created tasks. Use status=open to retrieve tasks awaiting completion.",
        parameters: [{ name: "status", in: "query", required: false, schema: { type: "string", enum: ["open"] }, description: "Filter to open tasks." }],
        responses: {
          "200": { description: "Task list.", content: { "application/json": { schema: { type: "object", additionalProperties: true } } } },
          "401": { $ref: "#/components/responses/Unauthorized" },
        },
      },
      post: {
        operationId: "createTask",
        summary: "Create a workspace task",
        description: "Create a task in the connected workspace, optionally linked to a campaign.",
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["title"], properties: { title: { type: "string", maxLength: 180 }, description: { type: "string" }, campaignId: { type: "string" } }, additionalProperties: false } } } },
        responses: {
          "201": { description: "Task created.", content: { "application/json": { schema: { type: "object", additionalProperties: true } } } },
          "400": { description: "Invalid task input." },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "404": { description: "Campaign not found." }
        }
      },
    },
    "/api/v1/tasks/{taskId}/complete": {
      parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" }, description: "Meridian task ID." }],
      post: {
        operationId: "completeTask",
        summary: "Complete a task",
        description: "Mark a dashboard-created task complete and store a short completion summary.",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/TaskCompletion" } } } },
        responses: {
          "200": { description: "Task completed.", content: { "application/json": { schema: { type: "object", additionalProperties: true } } } },
          "400": { description: "Invalid completion summary." },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "404": { description: "Task not found." },
        },
      },
    },
  },
});

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  return NextResponse.json(buildSpec(origin), {
    headers: {
      "Cache-Control": "public, max-age=300, s-maxage=300",
    },
  });
}
