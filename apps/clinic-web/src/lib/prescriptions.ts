import type { Letterhead } from "@/lib/letterhead";
import type { Sex } from "./patients";

// Types of the Prescriptions API (clinic-api/src/prescriptions), doctors only.

/** One line of an ordonnance. */
export type PrescriptionItem = {
	medication: string;
	posology: string | null;
	duration: string | null;
	/** Where the line was picked from: the AMMPS list or the doctor's own medicines. */
	ammpsId?: number | null;
	customMedicationId?: string | null;
};

/** An ordonnance; GET /prescriptions/visit/:id returns { prescription }, null until written. */
export type Prescription = {
	id: string;
	appointmentId: string;
	items: PrescriptionItem[];
	notes: string | null;
	/** The ordonnance reworded in the editor (sanitized HTML), printed as is; null = the lines. */
	body: string | null;
	updatedAt: string;
};

/** GET /prescriptions?patientId= — past ordonnances, newest first. */
export type PastPrescription = Prescription & { date: string; practitioner: string | null };

/** GET /prescriptions/medications — what this doctor prescribed before. */
export type KnownMedication = PrescriptionItem;

/** GET /prescriptions/visit/:id/print */
export type PrintedPrescription = {
	/** The doctor's letterhead (Paramètres › Papier à en-tête), or null: the plain header. */
	letterhead: Letterhead | null;
	items: PrescriptionItem[];
	notes: string | null;
	body: string | null;
	date: string;
	practitioner: string;
	weightKg: number | null;
	patient: { firstName: string; lastName: string; sex: Sex; birthDate: string | null; fileNumber: number };
	space: { name: string; city: string | null; address: string | null; phone: string | null };
	cabinet: {
		name: string;
		legalName: string | null;
		specialty: string | null;
		address: string | null;
		city: string | null;
		phone: string | null;
		email: string;
	};
};

/**
 * The form keeps text: an empty line has an empty medication. A line picked
 * from the suggestions keeps where it came from until its text is edited.
 */
export type ItemDraft = {
	key: string;
	medication: string;
	posology: string;
	duration: string;
	ammpsId: number | null;
	customMedicationId: string | null;
	/** Renewed from an old ordonnance, and the medicine has since been withdrawn (not sent). */
	warning?: "withdrawn" | "removed" | "deleted";
};

let keys = 0;
export const newItem = (from?: Partial<PrescriptionItem>): ItemDraft => ({
	key: `item-${++keys}`,
	medication: from?.medication ?? "",
	posology: from?.posology ?? "",
	duration: from?.duration ?? "",
	ammpsId: from?.ammpsId ?? null,
	customMedicationId: from?.customMedicationId ?? null,
});

/** What is sent: lines without a medication are left out; the source only when there is one. */
export const toItems = (drafts: ItemDraft[]): PrescriptionItem[] =>
	drafts
		.filter((d) => d.medication.trim())
		.map((d) => ({
			medication: d.medication.trim(),
			posology: d.posology.trim() || null,
			duration: d.duration.trim() || null,
			...(d.ammpsId !== null && { ammpsId: d.ammpsId }),
			...(d.customMedicationId !== null && { customMedicationId: d.customMedicationId }),
		}));

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * How a medication is taken, in one line as doctors write it:
 * "1 cp 3 fois par jour pendant 3 mois" (a duration already starting with
 * "pendant", "QSP"… is kept as typed).
 */
export function doseLine(item: Pick<PrescriptionItem, "posology" | "duration">) {
	const posology = item.posology?.trim() ?? "";
	const duration = item.duration?.trim() ?? "";
	if (!duration) return posology;
	const span = /^(pendant|durant|qsp|à vie|au long cours)/i.test(duration) ? duration : `pendant ${duration}`;
	if (!posology) return span.charAt(0).toUpperCase() + span.slice(1);
	return `${posology} ${span}`;
}

/**
 * One medication of the ordonnance as editor HTML: numbered (its own list,
 * starting at `n`, so how to take it can sit below unnumbered), its name
 * underlined in bold, then how to take it.
 */
export function prescriptionLine(item: PrescriptionItem, n: number) {
	const dose = doseLine(item);
	return `<ol start="${n}"><li><p><u><strong>${escapeHtml(item.medication)}</strong></u></p></li></ol>${dose ? `<p>${escapeHtml(dose)}</p>` : ""}`;
}

/**
 * The ordonnance as editor HTML, from its lines and advice, as written on
 * paper: each medication numbered, its name underlined, how to take it below, then the
 * advice. What the editor shows until the doctor rewords it.
 */
export function composePrescription(items: PrescriptionItem[], notes: string | null) {
	const advice = (notes ?? "")
		.split("\n")
		.map((line) => line.trim())
		.filter(Boolean)
		.map((line) => `<p>${escapeHtml(line)}</p>`);
	return [
		items.map((item, i) => prescriptionLine(item, i + 1)).join(""),
		advice.length ? `<p><strong>${ADVICE_HEADING}</strong></p>${advice.join("")}` : "",
	].join("");
}

/** The advice's heading in the composed text (where a medication added later goes before). */
export const ADVICE_HEADING = "Conseils";
