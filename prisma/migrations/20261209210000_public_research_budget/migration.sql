CREATE TABLE "PublicResearchBudget" (
  "day" DATE NOT NULL,
  "bucket" TEXT NOT NULL,
  "used" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "PublicResearchBudget_pkey" PRIMARY KEY ("day", "bucket"),
  CONSTRAINT "PublicResearchBudget_used_check" CHECK ("used" >= 0)
);
ALTER TABLE "PublicResearchBudget" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "PublicResearchBudget" FROM PUBLIC;
