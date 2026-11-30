-- AlterTable
ALTER TABLE "user" ADD COLUMN     "setupTokenExpiresAt" TIMESTAMP(3),
ADD COLUMN     "setupTokenHash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "user_setupTokenHash_key" ON "user"("setupTokenHash");
