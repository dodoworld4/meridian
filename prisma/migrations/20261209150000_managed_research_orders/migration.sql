CREATE TABLE "ManagedResearchOrder" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "offer" TEXT NOT NULL,
    "product" TEXT NOT NULL,
    "audience" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "campaignId" TEXT,
    "paymentReference" TEXT,
    "reportCsv" TEXT,
    CONSTRAINT "ManagedResearchOrder_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ManagedResearchOrder_createdAt_idx" ON "ManagedResearchOrder"("createdAt");

ALTER TABLE "ManagedResearchOrder" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ManagedResearchOrder" FROM PUBLIC;
