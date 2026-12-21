CREATE TABLE "WebSearchCache" (
    "key" TEXT NOT NULL,
    "resultJson" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WebSearchCache_pkey" PRIMARY KEY ("key")
);

CREATE INDEX "WebSearchCache_expiresAt_idx" ON "WebSearchCache"("expiresAt");

ALTER TABLE "WebSearchCache" ENABLE ROW LEVEL SECURITY;
