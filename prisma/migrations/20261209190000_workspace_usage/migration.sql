CREATE TABLE "WorkspaceUsage" (
    "userId" TEXT NOT NULL,
    "month" DATE NOT NULL,
    "webSourced" INTEGER NOT NULL DEFAULT 0,
    "research" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "WorkspaceUsage_pkey" PRIMARY KEY ("userId", "month"),
    CONSTRAINT "WorkspaceUsage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE,
    CONSTRAINT "WorkspaceUsage_nonnegative" CHECK ("webSourced" >= 0 AND "research" >= 0)
);

ALTER TABLE "WorkspaceUsage" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "WorkspaceUsage" FROM PUBLIC;
