-- Consolidate motherName/fatherName and motherPhoneNumber/fatherPhoneNumber
-- into a single parentName / parentPhoneNumber.
--
-- Strategy (mother wins, father fills the gaps): where the mother value is
-- empty, copy the father value into it. Then rename the mother columns to the
-- new parent columns and drop the father columns. No data is lost.

-- Backfill: only overwrite empty mother values with a non-empty father value.
UPDATE "Member"
SET "motherName" = "fatherName"
WHERE ("motherName" IS NULL OR "motherName" = '')
  AND "fatherName" IS NOT NULL
  AND "fatherName" <> '';

UPDATE "Member"
SET "motherPhoneNumber" = "fatherPhoneNumber"
WHERE ("motherPhoneNumber" IS NULL OR "motherPhoneNumber" = '')
  AND "fatherPhoneNumber" IS NOT NULL
  AND "fatherPhoneNumber" <> '';

-- Rename the (now consolidated) mother columns to parent columns.
ALTER TABLE "Member" RENAME COLUMN "motherName" TO "parentName";
ALTER TABLE "Member" RENAME COLUMN "motherPhoneNumber" TO "parentPhoneNumber";

-- Drop the redundant father columns.
ALTER TABLE "Member" DROP COLUMN "fatherName";
ALTER TABLE "Member" DROP COLUMN "fatherPhoneNumber";
