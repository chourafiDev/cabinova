ALTER TABLE "vital_signs" ADD COLUMN "appointment_id" uuid;--> statement-breakpoint
ALTER TABLE "vital_signs" ADD CONSTRAINT "vital_signs_appointment_id_appointments_id_fk" FOREIGN KEY ("appointment_id") REFERENCES "public"."appointments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "vital_signs_appointment_idx" ON "vital_signs" USING btree ("appointment_id");