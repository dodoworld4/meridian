ALTER TABLE "Prospect" ADD COLUMN "followUpAt" TIMESTAMP(3);
CREATE INDEX "Prospect_followUpAt_idx" ON "Prospect"("followUpAt");
