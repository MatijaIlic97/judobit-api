-- AlterTable
ALTER TABLE "Promotion" ADD COLUMN     "promotedAt" TIMESTAMP(3);

-- Every promotion created before this migration was applied the moment it was
-- saved, so mark them as promoted. Without this they would show up as pending
-- and could be promoted a second time.
UPDATE "Promotion" SET "promotedAt" = "date";
