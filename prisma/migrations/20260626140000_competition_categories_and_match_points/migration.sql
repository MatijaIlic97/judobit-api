-- AlterTable: manual points per match
ALTER TABLE "Match" ADD COLUMN     "points" INTEGER NOT NULL DEFAULT 0;

-- CreateTable: explicit competition participants carrying their weight category
CREATE TABLE "CompetitionParticipant" (
    "id" SERIAL NOT NULL,
    "competitionId" INTEGER NOT NULL,
    "memberId" INTEGER NOT NULL,
    "category" TEXT NOT NULL,

    CONSTRAINT "CompetitionParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CompetitionParticipant_competitionId_memberId_key" ON "CompetitionParticipant"("competitionId", "memberId");

-- AddForeignKey
ALTER TABLE "CompetitionParticipant" ADD CONSTRAINT "CompetitionParticipant_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompetitionParticipant" ADD CONSTRAINT "CompetitionParticipant_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- DropTable: replace the implicit Competition<->Member many-to-many with the explicit join above
DROP TABLE "_CompetitionToMember";
