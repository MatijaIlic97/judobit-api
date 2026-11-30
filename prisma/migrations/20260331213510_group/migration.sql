-- CreateEnum
CREATE TYPE "Group" AS ENUM ('JUDOCULJAK', 'JUDO1', 'JUDO2', 'JUDO3');

-- AlterTable
ALTER TABLE "Member" ADD COLUMN     "group" "Group" NOT NULL DEFAULT 'JUDO1';
