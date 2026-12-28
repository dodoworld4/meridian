/* Call scripts: a rep-edited script is persisted per lead (falls back to the
   generated script when empty) and suppression entries can be recorded. */
ALTER TABLE "Prospect" ADD COLUMN     "scriptJson" TEXT;

-- CreateTable
CREATE TABLE "SuppressionList" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "campaignId" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'do_not_contact',
    "value" TEXT NOT NULL,
    "valueKind" TEXT NOT NULL DEFAULT 'email',
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SuppressionList_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SuppressionList_accountId_value_idx" ON "SuppressionList"("accountId", "value");

-- CreateIndex
CREATE INDEX "SuppressionList_campaignId_idx" ON "SuppressionList"("campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "SuppressionList_accountId_kind_value_key" ON "SuppressionList"("accountId", "kind", "value");

-- AddForeignKey
ALTER TABLE "SuppressionList" ADD CONSTRAINT "SuppressionList_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SuppressionList" ADD CONSTRAINT "SuppressionList_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
