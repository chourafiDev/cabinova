CREATE TABLE "appointment_motifs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "appointments" ADD COLUMN "motifs" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "appointment_motifs" ADD CONSTRAINT "appointment_motifs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "appointment_motifs_name_idx" ON "appointment_motifs" USING btree (lower("name"));--> statement-breakpoint
-- The starting list, for every cabinet (renamed or removed in Paramètres › Motifs).
INSERT INTO "appointment_motifs" ("name") VALUES
	('Fièvre'), ('Toux'), ('Angine / mal de gorge'), ('Céphalées'), ('Douleurs abdominales'),
	('Douleurs thoraciques'), ('Lombalgie'), ('Douleurs articulaires'), ('Fatigue'), ('Vertiges'),
	('Allergie'), ('Problème de peau'), ('HTA'), ('Diabète'), ('Suivi de maladie chronique'),
	('Renouvellement d''ordonnance'), ('Résultats d''analyses'), ('Bilan de santé'),
	('Certificat médical'), ('Suivi de grossesse'), ('Vaccination'), ('Contrôle')
ON CONFLICT DO NOTHING;
