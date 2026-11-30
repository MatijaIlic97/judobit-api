/*
  Warnings:

  - Changed the type of `group` on the `Training` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- AlterTable
ALTER TABLE "Training" DROP COLUMN "group",
ADD COLUMN     "group" "Group" NOT NULL;
