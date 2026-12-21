CREATE TYPE "public"."mutuelle_status" AS ENUM('to_send', 'sent', 'reimbursed', 'rejected');--> statement-breakpoint
ALTER TABLE "charges" ADD COLUMN "mutuelle_status" "mutuelle_status" DEFAULT 'to_send' NOT NULL;--> statement-breakpoint
ALTER TABLE "charges" ADD COLUMN "invoiced" boolean DEFAULT false NOT NULL;