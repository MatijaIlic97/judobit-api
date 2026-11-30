-- Secret code in each training's QR link; check-in requires it.
-- Nullable: trainings created before this have no code (their check-in
-- windows closed long ago).

-- AlterTable
ALTER TABLE "Training" ADD COLUMN     "checkinCode" TEXT;
