BEGIN;

ALTER TABLE "Campaign" ADD COLUMN "buyerIcp" JSONB;

ALTER TABLE "Prospect"
  ADD COLUMN "targetAccountEvidence" JSONB,
  ADD COLUMN "recentSignal" JSONB,
  ADD COLUMN "outcome" TEXT,
  ADD COLUMN "outcomeReason" TEXT;

CREATE INDEX "Prospect_campaignId_outcome_idx" ON "Prospect"("campaignId", "outcome");

CREATE TABLE "WebsiteIcpCache" (
  "url" TEXT NOT NULL,
  "result" JSONB NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WebsiteIcpCache_pkey" PRIMARY KEY ("url")
);

CREATE TABLE "TargetAccountRun" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "candidates" JSONB NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TargetAccountRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TargetAccountRun_expiresAt_idx" ON "TargetAccountRun"("expiresAt");

-- These tables are used only by Meridian's server-side Prisma role.
ALTER TABLE "WebsiteIcpCache" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TargetAccountRun" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "WebsiteIcpCache", "TargetAccountRun" FROM PUBLIC;

COMMIT;
