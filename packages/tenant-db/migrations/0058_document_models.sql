CREATE TYPE "public"."document_model_kind" AS ENUM('letter', 'report', 'prescription');--> statement-breakpoint
CREATE TABLE "document_models" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"practitioner_id" uuid NOT NULL,
	"kind" "document_model_kind" NOT NULL,
	"name" text NOT NULL,
	"body" text,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "document_models" ADD CONSTRAINT "document_models_practitioner_id_users_id_fk" FOREIGN KEY ("practitioner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "document_models_name_idx" ON "document_models" USING btree ("practitioner_id","kind",lower("name"));