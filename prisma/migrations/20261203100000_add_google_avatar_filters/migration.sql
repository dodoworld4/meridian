-- Brings the migration history in line with schema.prisma.
-- Idempotent: the same changes may already have been applied by hand.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "googleId" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "avatarUrl" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "User_googleId_key" ON "User"("googleId");
ALTER TABLE "Campaign" ADD COLUMN IF NOT EXISTS "filtersJson" TEXT;
