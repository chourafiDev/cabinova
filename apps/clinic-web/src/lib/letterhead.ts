// Paramètres › Papier à en-tête (clinic-api src/letterheads): each doctor's letterhead.

/** One side: French (start) or Arabic (end), as on Moroccan papers. */
export type LetterheadSide = {
	/** « Dr. Hind OUAKRIM ». */
	name: string;
	/** Specialty lines, under the name. */
	lines: string[];
	/** Everything else (diplomas, what the doctor treats…): rich text, cleaned HTML. */
	body: string;
};

export type Letterhead = {
	/** #rrggbb: the name, the rules, the bullets, the footer band. */
	color: string;
	/** The logo, faint, behind the text. */
	watermark: boolean;
	/** How faint, in % (WATERMARK_OPACITY). */
	watermarkOpacity: number;
	/** data:image/… URL, or null. */
	logo: string | null;
	fr: LetterheadSide;
	ar: LetterheadSide;
	/** The footer band's text (address, phone): rich text, cleaned HTML. */
	footer: string;
};

export const LETTERHEAD_KEY = ["letterhead"] as const;

/** The watermark's opacity, in % (dto.ts takes 3 to 30). */
export const WATERMARK_OPACITY = { min: 3, max: 30, default: 7 } as const;

/** Accent colours offered (any other in the colour field). */
export const LETTERHEAD_COLORS = ["#0f766e", "#0e7490", "#1d4ed8", "#4338ca", "#613f75", "#be123c", "#b45309", "#334155"];

/** Raster logos are shrunk to this width before saving (SVGs kept as they are). */
export const LOGO_MAX_PX = 600;
/** What the API takes (dto.ts MAX_LOGO_LENGTH). */
export const LOGO_MAX_LENGTH = 400_000;

const EMPTY_SIDE: LetterheadSide = { name: "", lines: [], body: "" };

/** A first draft from what the cabinet already knows. */
export function draftLetterhead(doctor: string, specialty: string | null): Letterhead {
	return {
		color: LETTERHEAD_COLORS[0],
		watermark: true,
		watermarkOpacity: WATERMARK_OPACITY.default,
		logo: null,
		fr: { ...EMPTY_SIDE, name: `Dr. ${doctor.replace(/^\s*(dr|docteur)\.?\s+/i, "")}`, lines: specialty ? [specialty] : [] },
		ar: { ...EMPTY_SIDE },
		footer: "",
	};
}

/** The documents it is printed on, for the preview. */
export const LETTERHEAD_DOCUMENTS = ["prescription", "certificate", "report", "letter", "lab"] as const;
export type LetterheadDocument = (typeof LETTERHEAD_DOCUMENTS)[number];
