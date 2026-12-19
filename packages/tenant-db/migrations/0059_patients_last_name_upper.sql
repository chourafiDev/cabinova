-- Patients' last names are always in capitals (the API saves them so from now on):
-- the ones already there too. ICU, so accents follow (« é » → « É »); Arabic is unchanged.
UPDATE "patients"
SET "last_name" = upper("last_name" COLLATE "und-x-icu")
WHERE "last_name" <> upper("last_name" COLLATE "und-x-icu");
