/* Live product launch: free plan for new signups + Payment receipts.
   Applied automatically on Vercel via `prisma migrate deploy`. */

-- New accounts start on the Free plan
ALTER TABLE "User" ALTER COLUMN "plan" SET DEFAULT 'free';

-- Fold legacy plan values into the new ids (old demo/starter accounts -> free;
-- their limits are recomputed from the plan config at runtime)
UPDATE "User" SET "plan" = 'free' WHERE "plan" IN ('starter', 'demo');

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "cycle" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'paid',
    "provider" TEXT NOT NULL DEFAULT 'sandbox',
    "reference" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Payment_reference_key" ON "Payment"("reference");

-- CreateIndex
CREATE INDEX "Payment_userId_createdAt_idx" ON "Payment"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
