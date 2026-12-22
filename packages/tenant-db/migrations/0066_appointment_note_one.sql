-- One pending note per patient: keep the newest, drop the older ones.
DELETE FROM "appointment_notes" n USING "appointment_notes" newer
 WHERE n."done_at" IS NULL AND newer."done_at" IS NULL
   AND newer."patient_id" = n."patient_id"
   AND (newer."created_at", newer."id") > (n."created_at", n."id");--> statement-breakpoint
DROP INDEX "appointment_notes_pending_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "appointment_notes_pending_idx" ON "appointment_notes" USING btree ("patient_id") WHERE "appointment_notes"."done_at" is null;
