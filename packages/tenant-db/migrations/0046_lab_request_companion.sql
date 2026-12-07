-- Safe to re-run: an earlier draft of this migration also added companion_sex.
ALTER TABLE "lab_requests" ADD COLUMN IF NOT EXISTS "companion_name" text;--> statement-breakpoint
ALTER TABLE "lab_requests" DROP COLUMN IF EXISTS "companion_sex";
