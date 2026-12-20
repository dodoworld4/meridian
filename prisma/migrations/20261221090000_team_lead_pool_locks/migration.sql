-- Team lead pool: call locks, round-robin cursor and dashboard indexes.
-- Additive only — safe to run on a live database.

-- AlterTable
ALTER TABLE "Prospect" ADD COLUMN     "lockedById" TEXT,
ADD COLUMN     "lockedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "roundRobinCursor" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Prospect_ownerId_idx" ON "Prospect"("ownerId");

-- CreateIndex
CREATE INDEX "Prospect_campaignId_ownerId_idx" ON "Prospect"("campaignId", "ownerId");

-- CreateIndex
CREATE INDEX "Prospect_lockedById_idx" ON "Prospect"("lockedById");

-- CreateIndex
CREATE INDEX "ActivityEvent_campaignId_createdAt_idx" ON "ActivityEvent"("campaignId", "createdAt");

-- CreateIndex
CREATE INDEX "ActivityEvent_userId_createdAt_type_idx" ON "ActivityEvent"("userId", "createdAt", "type");

-- AddForeignKey
ALTER TABLE "Prospect" ADD CONSTRAINT "Prospect_lockedById_fkey" FOREIGN KEY ("lockedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
