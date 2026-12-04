CREATE TABLE "ChatGptGrant" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenVersion" INTEGER NOT NULL,
    "clientId" TEXT NOT NULL,
    "redirectUri" TEXT NOT NULL,
    "resource" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "codeHash" TEXT,
    "codeChallenge" TEXT,
    "accessHash" TEXT,
    "accessExpiresAt" TIMESTAMP(3),
    "refreshHash" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ChatGptGrant_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ChatGptGrant_codeHash_key" ON "ChatGptGrant"("codeHash");
CREATE UNIQUE INDEX "ChatGptGrant_accessHash_key" ON "ChatGptGrant"("accessHash");
CREATE UNIQUE INDEX "ChatGptGrant_refreshHash_key" ON "ChatGptGrant"("refreshHash");
CREATE INDEX "ChatGptGrant_userId_expiresAt_idx" ON "ChatGptGrant"("userId", "expiresAt");

ALTER TABLE "ChatGptGrant" ADD CONSTRAINT "ChatGptGrant_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
