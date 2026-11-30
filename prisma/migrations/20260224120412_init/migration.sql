-- CreateEnum
CREATE TYPE "Role" AS ENUM ('TRAINER', 'ADMIN');

-- CreateEnum
CREATE TYPE "Location" AS ENUM ('NORTH_DOJO', 'SOUTH_DOJO', 'WEST_DOJO', 'SCHOOL_GYM');

-- CreateEnum
CREATE TYPE "Belt" AS ENUM ('WHITE', 'YELLOW', 'ORANGE', 'GREEN', 'BLUE', 'BROWN', 'BLACK');

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'TRAINER',

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Member" (
    "id" SERIAL NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "dob" TIMESTAMP(3) NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "belt" "Belt" NOT NULL,
    "lastPromotion" TIMESTAMP(3) NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "location" "Location" NOT NULL,
    "motherName" TEXT NOT NULL,
    "fatherName" TEXT NOT NULL,
    "motherPhoneNumber" TEXT NOT NULL,
    "fatherPhoneNumber" TEXT NOT NULL,
    "lastPayment" TIMESTAMP(3) NOT NULL,
    "picture" TEXT NOT NULL,
    "lastMedicalCheck" TIMESTAMP(3) NOT NULL,
    "lastRegistrationDate" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Training" (
    "id" SERIAL NOT NULL,
    "location" "Location" NOT NULL,
    "group" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "description" TEXT NOT NULL,

    CONSTRAINT "Training_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_MemberToTraining" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_MemberToTraining_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "_MemberToTraining_B_index" ON "_MemberToTraining"("B");

-- AddForeignKey
ALTER TABLE "_MemberToTraining" ADD CONSTRAINT "_MemberToTraining_A_fkey" FOREIGN KEY ("A") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_MemberToTraining" ADD CONSTRAINT "_MemberToTraining_B_fkey" FOREIGN KEY ("B") REFERENCES "Training"("id") ON DELETE CASCADE ON UPDATE CASCADE;
