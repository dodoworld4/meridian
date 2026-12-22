ALTER TABLE "Prospect" ADD COLUMN "briefPending" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "CampaignJob"
  ADD COLUMN "items" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN "nextRunAt" TIMESTAMP(3),
  ADD COLUMN "targetUrl" TEXT,
  ADD COLUMN "targetRunId" TEXT;

CREATE TABLE "ProviderHealth" (
  "id" TEXT PRIMARY KEY, "provider" TEXT NOT NULL,
  "consecutive" INTEGER NOT NULL DEFAULT 0, "accessErrors" INTEGER NOT NULL DEFAULT 0,
  "blockedUntil" TIMESTAMP(3), "lastSuccess" TIMESTAMP(3), "lastFailure" TIMESTAMP(3),
  "lastError" TEXT, "lastStatus" INTEGER,
  "remaining" DOUBLE PRECISION, "allowance" DOUBLE PRECISION,
  "balanceAt" TIMESTAMP(3), "unit" TEXT
);
CREATE TABLE "ProviderUsage" (
  "id" TEXT NOT NULL, "provider" TEXT NOT NULL, "day" TEXT NOT NULL,
  "calls" INTEGER NOT NULL DEFAULT 0, "failures" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY ("id", "day")
);
CREATE INDEX "ProviderUsage_day_provider_idx" ON "ProviderUsage"("day", "provider");
ALTER TABLE "ProviderHealth" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProviderUsage" ENABLE ROW LEVEL SECURITY;
