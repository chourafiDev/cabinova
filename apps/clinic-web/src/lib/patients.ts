import { differenceInYears, parseISO } from "date-fns";
import { z } from "zod";

// Types, labels and form schema of the Patients API (clinic-api/src/patients).

export const SEX_LABELS = { male: "Homme", female: "Femme" } as const;
export type Sex = keyof typeof SEX_LABELS;

/**
 * The coverages every cabinet starts with, stored by key and translated
 * (common.coverage), and "none". The list itself is the cabinet's
 * (Paramètres › Couvertures): its own ones are stored by name.
 */
export const BUILT_IN_COVERAGES = ["none", "cnss", "cnops", "amo_tadamon", "far", "private"] as const;
type BuiltInCoverage = (typeof BUILT_IN_COVERAGES)[number];
/** Longest coverage name (clinic-api COVERAGE_NAME_MAX). */
export const COVERAGE_NAME_MAX = 60;

/** One of the cabinet's coverages (GET /coverages); `name` is what a patient's file holds. */
export type CoverageOption = { id: string; name: string };
/** A coverage in Settings, with the number of patient files that use it. */
export type ManagedCoverage = CoverageOption & { patients: number };
export const COVERAGES_KEY = ["coverages"] as const;

/** A coverage as shown: a built-in key translated, the cabinet's own name as typed. */
export const coverageLabel = (coverage: string, common: (key: `coverage.${BuiltInCoverage}`) => string) =>
	(BUILT_IN_COVERAGES as readonly string[]).includes(coverage) ? common(`coverage.${coverage as BuiltInCoverage}`) : coverage;

/** Built-in answers of "Source" (clinic-api PATIENT_SOURCES); labels in common.source. */
export const PATIENT_SOURCES = ["word_of_mouth", "doctor", "internet", "social", "walk_in", "other"] as const;
export type PatientSource = (typeof PATIENT_SOURCES)[number];
/** Longest source, built-in or the cabinet's own (clinic-api SOURCE_NAME_MAX). */
export const SOURCE_NAME_MAX = 60;

/** A source the cabinet added beside the built-in ones (GET /patient-sources). */
export type CustomSource = { id: string; name: string };
/** A custom source in Settings, with the number of patient files that use it. */
export type ManagedSource = CustomSource & { patients: number };
export const PATIENT_SOURCES_KEY = ["patient-sources"] as const;

export const isBuiltInSource = (source: string): source is PatientSource =>
	(PATIENT_SOURCES as readonly string[]).includes(source);

/** A patient's source as shown: a built-in key translated, the cabinet's own name as typed. */
export const sourceLabel = (source: string, common: (key: `source.${PatientSource}`) => string) =>
	isBuiltInSource(source) ? common(`source.${source}`) : source;

export type PatientRow = {
	id: string;
	fileNumber: number;
	firstName: string;
	lastName: string;
	sex: Sex;
	birthDate: string | null;
	cin: string | null;
	phone: string | null;
	city: string | null;
	/** "none", a built-in key or the cabinet's own name: shown with coverageLabel. */
	coverage: string;
	archivedAt: string | null;
	/** Why it was archived (asked when archiving). */
	archiveReason?: string | null;
	createdAt: string;
	/** Missed appointments ("Absent"); flagged from NO_SHOW_RISK. */
	noShows: number;
};

/** GET /patients/homonyms — a file with the same name (accents, case, order aside). */
export type Homonym = Pick<PatientRow, "id" | "fileNumber" | "firstName" | "lastName" | "sex" | "birthDate" | "phone" | "cin" | "archivedAt">;

export type Patient = PatientRow & {
	email: string | null;
	address: string | null;
	coverageNumber: string | null;
	insurer: string | null;
	/** A built-in key (PATIENT_SOURCES) or the name of one of the cabinet's own sources. */
	source: string | null;
	emergencyContactName: string | null;
	emergencyContactPhone: string | null;
	notes: string | null;
	updatedAt: string;
};

export type PatientsPage = { data: PatientRow[]; total: number; pageCount: number };

export const fullName = (p: Pick<Patient, "firstName" | "lastName">) => `${p.lastName.toUpperCase()} ${p.firstName}`;

/** "N° 00042" */
export const formatFileNumber = (n: number) => `N° ${String(n).padStart(5, "0")}`;

export const ageOf = (birthDate: string | null) =>
	birthDate ? differenceInYears(new Date(), parseISO(birthDate)) : null;

/** Kept left to right inside Arabic text, where spaced digit groups would swap. */
export const ltrText = (text: string) => `\u2066${text}\u2069`;

/** "0612345678" → "06 12 34 56 78"; other formats unchanged. */
export function formatPhone(phone: string | null) {
	if (!phone) return "";
	return ltrText(/^0\d{9}$/.test(phone) ? phone.replace(/(\d{2})(?=\d)/g, "$1 ") : phone);
}

const optional = (max: number) => z.string().trim().max(max);

/** Patient form. Empty strings mean "not provided" (the API stores null). */
export function patientSchemaOf(t: (key: "phone" | "lastName" | "firstName" | "sex" | "date" | "cin" | "email") => string) {
	const phone = z
		.string()
		.trim()
		.refine((v) => !v || /^\+?\d{9,15}$/.test(v.replace(/(?!^\+)\D/g, "")), t("phone"));
	return z.object({
		lastName: z.string().trim().min(1, t("lastName")).max(80),
		firstName: z.string().trim().min(1, t("firstName")).max(80),
		sex: z.enum(["male", "female"], { error: t("sex") }),
		birthDate: z
			.string()
			.refine((v) => !v || (v >= "1900-01-01" && v <= new Date().toISOString().slice(0, 10)), t("date")),
		cin: z
			.string()
			.trim()
			.toUpperCase()
			.refine((v) => !v || /^[A-Z]{1,2}\d{1,7}$/.test(v), t("cin")),
		phone,
		email: z.union([z.literal(""), z.email(t("email"))]),
		address: optional(300),
		city: optional(80),
		coverage: z.string().max(COVERAGE_NAME_MAX),
		coverageNumber: optional(50),
		insurer: optional(120),
		// "" = not provided.
		source: z.string().trim().max(SOURCE_NAME_MAX),
		emergencyContactName: optional(120),
		emergencyContactPhone: phone,
		notes: optional(2000),
	});
}
export type PatientInput = z.infer<ReturnType<typeof patientSchemaOf>>;

export const EMPTY_PATIENT: PatientInput = {
	lastName: "",
	firstName: "",
	// Not chosen yet: fails validation with "Sexe requis".
	sex: "" as Sex,
	birthDate: "",
	cin: "",
	phone: "",
	email: "",
	address: "",
	city: "",
	coverage: "none",
	coverageNumber: "",
	insurer: "",
	source: "",
	emergencyContactName: "",
	emergencyContactPhone: "",
	notes: "",
};

export const toInput = (p: Patient): PatientInput => ({
	lastName: p.lastName,
	firstName: p.firstName,
	sex: p.sex,
	birthDate: p.birthDate ?? "",
	cin: p.cin ?? "",
	phone: p.phone ?? "",
	email: p.email ?? "",
	address: p.address ?? "",
	city: p.city ?? "",
	coverage: p.coverage,
	coverageNumber: p.coverageNumber ?? "",
	insurer: p.insurer ?? "",
	source: p.source ?? "",
	emergencyContactName: p.emergencyContactName ?? "",
	emergencyContactPhone: p.emergencyContactPhone ?? "",
	notes: p.notes ?? "",
});

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

/** Antécédents, doctors only (absent from the API response for other staff). */
export type MedicalProfile = {
	bloodGroup: BloodGroup | null;
	medicalHistory: string | null;
	surgicalHistory: string | null;
	familyHistory: string | null;
	currentTreatments: string | null;
	toxicHabits: string | null;
	gynecoHistory: string | null;
	riskFactors: string | null;
	/** Shown at the top of every visit; edited on its own (the dossier). */
	permanentNote: string | null;
	/** Antécédents as one rich-text note (HTML), edited in the dossier's Interrogatoire tab. */
	antecedents: string | null;
	updatedAt: string;
};

/** The text fields of the medical profile, in display order. */
export const PROFILE_FIELDS = [
	{ name: "currentTreatments", placeholder: true },
	{ name: "riskFactors", placeholder: true },
	{ name: "medicalHistory" },
	{ name: "surgicalHistory" },
	{ name: "familyHistory" },
	{ name: "toxicHabits", placeholder: true },
	{ name: "gynecoHistory", placeholder: true, female: true },
] as const satisfies readonly {
	name: keyof MedicalProfile;
	placeholder?: boolean;
	alert?: boolean;
	/** Only asked for women. */
	female?: boolean;
}[];

/** GET /patients/:id — `medicalProfile` only for doctors (undefined otherwise, null when empty). */
export type PatientFile = Patient & { medicalProfile?: MedicalProfile | null };

/** Roles that see medical data, as in clinic-api auth/roles.ts. */


/** The file over the Patients list: from the server (redirects). In the app, usePatientHref keeps the current page. */
export const patientHref = (id: string) => `/patients?patient=${id}`;

/** The doctor's page for a patient; with a visit, its consultation is open for writing. */
export const dossierHref = (patientId: string, visitId?: string) =>
	`/dossier/${patientId}${visitId ? `?visit=${visitId}` : ""}`;
export const NEW_PATIENT_HREF = "/patients?nouveau=1";
