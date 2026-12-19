import type { PrescriptionItem } from "./prescriptions";

/** What a doctor's own model writes (certificats and bilans have their own models). */
export type DocumentModelKind = "letter" | "report" | "prescription";

/** A doctor's own model: a lettre or compte rendu text, or an ordonnance type (its lines and advice). */
export type DocumentModel = {
	id: string;
	kind: DocumentModelKind;
	name: string;
	body: string | null;
	items: PrescriptionItem[];
	notes: string | null;
	updatedAt: string;
};

export const documentModelsKey = (kind: DocumentModelKind) => ["document-models", kind];
