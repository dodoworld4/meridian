CREATE TABLE "ProspectResearch" (
    "prospectId" TEXT NOT NULL,
    "inputKey" TEXT NOT NULL,
    "briefJson" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProspectResearch_pkey" PRIMARY KEY ("prospectId"),
    CONSTRAINT "ProspectResearch_prospectId_fkey" FOREIGN KEY ("prospectId") REFERENCES "Prospect"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ResearchProviderSlot" (
    "provider" TEXT NOT NULL,
    "slot" INTEGER NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ResearchProviderSlot_pkey" PRIMARY KEY ("provider", "slot")
);

ALTER TABLE "ProspectResearch" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ResearchProviderSlot" ENABLE ROW LEVEL SECURITY;

CREATE INDEX "Prospect_campaignId_status_createdAt_idx" ON "Prospect"("campaignId", "status", "createdAt");
