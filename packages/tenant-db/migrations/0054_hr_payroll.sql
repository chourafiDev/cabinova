CREATE TABLE "employee_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"job_title" text,
	"cin" text,
	"phone" text,
	"address" text,
	"birth_date" date,
	"hire_date" date,
	"space_id" uuid,
	"salary" integer,
	"cnss_number" text,
	"cnss_rate" numeric(5, 2),
	"income_tax" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "employee_profiles_salary_positive" CHECK ("employee_profiles"."salary" is null or "employee_profiles"."salary" >= 0),
	CONSTRAINT "employee_profiles_tax_positive" CHECK ("employee_profiles"."income_tax" is null or "employee_profiles"."income_tax" >= 0),
	CONSTRAINT "employee_profiles_cnss_rate_range" CHECK ("employee_profiles"."cnss_rate" is null or "employee_profiles"."cnss_rate" between 0 and 100)
);
--> statement-breakpoint
CREATE TABLE "pay_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"year" smallint NOT NULL,
	"month" smallint NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"validated_at" timestamp with time zone,
	"validated_by" uuid,
	"paid_on" date,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pay_runs_month_range" CHECK ("pay_runs"."month" between 1 and 12),
	CONSTRAINT "pay_runs_status" CHECK ("pay_runs"."status" in ('draft', 'validated', 'paid'))
);
--> statement-breakpoint
CREATE TABLE "payslip_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"payslip_id" uuid NOT NULL,
	"type" text NOT NULL,
	"label" text NOT NULL,
	"quantity" numeric(7, 2),
	"amount" integer NOT NULL,
	"position" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "payslip_items_type" CHECK ("payslip_items"."type" in ('bonus', 'overtime', 'absence', 'advance')),
	CONSTRAINT "payslip_items_amount_positive" CHECK ("payslip_items"."amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "payslips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"base_salary" integer DEFAULT 0 NOT NULL,
	"cnss" integer DEFAULT 0 NOT NULL,
	"income_tax" integer DEFAULT 0 NOT NULL,
	"gross" integer DEFAULT 0 NOT NULL,
	"net" integer DEFAULT 0 NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "employee_profiles" ADD CONSTRAINT "employee_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_profiles" ADD CONSTRAINT "employee_profiles_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pay_runs" ADD CONSTRAINT "pay_runs_validated_by_users_id_fk" FOREIGN KEY ("validated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pay_runs" ADD CONSTRAINT "pay_runs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payslip_items" ADD CONSTRAINT "payslip_items_payslip_id_payslips_id_fk" FOREIGN KEY ("payslip_id") REFERENCES "public"."payslips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payslips" ADD CONSTRAINT "payslips_run_id_pay_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."pay_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payslips" ADD CONSTRAINT "payslips_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "employee_profiles_cin_idx" ON "employee_profiles" USING btree (upper("cin")) WHERE "employee_profiles"."cin" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "pay_runs_month_idx" ON "pay_runs" USING btree ("year","month");--> statement-breakpoint
CREATE INDEX "payslip_items_payslip_idx" ON "payslip_items" USING btree ("payslip_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payslips_run_user_idx" ON "payslips" USING btree ("run_id","user_id");--> statement-breakpoint
CREATE INDEX "payslips_user_idx" ON "payslips" USING btree ("user_id");