-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Belt" ADD VALUE 'NO_BELT';
ALTER TYPE "Belt" ADD VALUE 'WHITE_YELLOW';
ALTER TYPE "Belt" ADD VALUE 'YELLOW_ORANGE';
ALTER TYPE "Belt" ADD VALUE 'ORANGE_GREEN';
ALTER TYPE "Belt" ADD VALUE 'GREEN_BLUE';

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "location" "Location" NOT NULL DEFAULT 'SOUTH_DOJO';

-- CreateTable
CREATE TABLE "Promotion" (
    "id" SERIAL NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Promotion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PromotionEntry" (
    "id" SERIAL NOT NULL,
    "promotionId" INTEGER NOT NULL,
    "memberId" INTEGER NOT NULL,
    "fromBelt" "Belt" NOT NULL,
    "toBelt" "Belt" NOT NULL,

    CONSTRAINT "PromotionEntry_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "PromotionEntry" ADD CONSTRAINT "PromotionEntry_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "Promotion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromotionEntry" ADD CONSTRAINT "PromotionEntry_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
