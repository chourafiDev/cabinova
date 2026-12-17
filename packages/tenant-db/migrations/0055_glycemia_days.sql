CREATE TABLE "glycemia_days" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"appointment_id" uuid,
	"day" date NOT NULL,
	"fasting" numeric(4, 2),
	"after_breakfast" numeric(4, 2),
	"before_lunch" numeric(4, 2),
	"after_lunch" numeric(4, 2),
	"before_dinner" numeric(4, 2),
	"after_dinner" numeric(4, 2),
	"note" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "glycemia_days_fasting_range" CHECK ("glycemia_days"."fasting" is null or "glycemia_days"."fasting" between 0.1 and 9.99),
	CONSTRAINT "glycemia_days_after_breakfast_range" CHECK ("glycemia_days"."after_breakfast" is null or "glycemia_days"."after_breakfast" between 0.1 and 9.99),
	CONSTRAINT "glycemia_days_before_lunch_range" CHECK ("glycemia_days"."before_lunch" is null or "glycemia_days"."before_lunch" between 0.1 and 9.99),
	CONSTRAINT "glycemia_days_after_lunch_range" CHECK ("glycemia_days"."after_lunch" is null or "glycemia_days"."after_lunch" between 0.1 and 9.99),
	CONSTRAINT "glycemia_days_before_dinner_range" CHECK ("glycemia_days"."before_dinner" is null or "glycemia_days"."before_dinner" between 0.1 and 9.99),
	CONSTRAINT "glycemia_days_after_dinner_range" CHECK ("glycemia_days"."after_dinner" is null or "glycemia_days"."after_dinner" between 0.1 and 9.99)
);
--> statement-breakpoint
ALTER TABLE "glycemia_days" ADD CONSTRAINT "glycemia_days_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "glycemia_days" ADD CONSTRAINT "glycemia_days_appointment_id_appointments_id_fk" FOREIGN KEY ("appointment_id") REFERENCES "public"."appointments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "glycemia_days" ADD CONSTRAINT "glycemia_days_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "glycemia_days_patient_day_idx" ON "glycemia_days" USING btree ("patient_id","day");