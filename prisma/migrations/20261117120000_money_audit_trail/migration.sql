-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "createdById" INTEGER;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "createdById" INTEGER,
ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "deletedById" INTEGER,
ADD COLUMN     "previousLastPayments" JSONB;

-- AlterTable
ALTER TABLE "Revenue" ADD COLUMN     "createdById" INTEGER;
