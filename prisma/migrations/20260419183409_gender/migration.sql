-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('M', 'F');

-- AlterTable
ALTER TABLE "Member" ADD COLUMN     "gender" "Gender" NOT NULL DEFAULT 'M';
