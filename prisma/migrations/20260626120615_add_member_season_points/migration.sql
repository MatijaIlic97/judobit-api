-- Replace Member.yearlyPoints with a per-season history table.
-- The current single yearlyPoints value is preserved by backfilling it into
-- the current year's MemberSeasonPoints row before the column is dropped.

-- CreateTable
CREATE TABLE "MemberSeasonPoints" (
    "id" SERIAL NOT NULL,
    "memberId" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MemberSeasonPoints_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MemberSeasonPoints_memberId_year_key" ON "MemberSeasonPoints"("memberId", "year");

-- AddForeignKey
ALTER TABLE "MemberSeasonPoints" ADD CONSTRAINT "MemberSeasonPoints_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: carry existing points into the current season so no history is lost.
INSERT INTO "MemberSeasonPoints" ("memberId", "year", "points")
SELECT "id", EXTRACT(YEAR FROM CURRENT_DATE)::int, "yearlyPoints"
FROM "Member"
WHERE "yearlyPoints" <> 0;

-- AlterTable
ALTER TABLE "Member" DROP COLUMN "yearlyPoints";
