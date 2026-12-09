CREATE TABLE "GtmPlaybook" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" TEXT NOT NULL,
  "brief" TEXT NOT NULL,
  "query" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "GtmMatch" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "playbookId" TEXT NOT NULL REFERENCES "GtmPlaybook"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "accountKey" TEXT NOT NULL,
  "company" TEXT NOT NULL,
  "fit" TEXT NOT NULL,
  "opener" TEXT NOT NULL,
  "evidence" TEXT NOT NULL,
  "sourceUrl" TEXT NOT NULL,
  "sourceTitle" TEXT NOT NULL,
  "sourceDate" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE INDEX "GtmPlaybook_userId_createdAt_idx" ON "GtmPlaybook"("userId", "createdAt");
CREATE INDEX "GtmMatch_playbookId_createdAt_idx" ON "GtmMatch"("playbookId", "createdAt");
CREATE UNIQUE INDEX "GtmMatch_playbookId_accountKey_key" ON "GtmMatch"("playbookId", "accountKey");
