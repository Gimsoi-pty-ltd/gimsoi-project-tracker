-- Project fields added to schema.prisma for the Sprint 5 AI formulas (GM-AI-001) without a migration.
-- IF NOT EXISTS keeps this safe on databases that were synced with `prisma db push`.
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "availableCapacity" DOUBLE PRECISION;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "assignedEffort" DOUBLE PRECISION;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "riskScore" DOUBLE PRECISION;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "baselineDurationDays" INTEGER;
