/** Cycle glycémique: the sheet a diabetic patient fills at home, a row per day (g/L). */

export const GLYCEMIA_SLOTS = [
	"fasting",
	"afterBreakfast",
	"beforeLunch",
	"afterLunch",
	"beforeDinner",
	"afterDinner",
] as const;
export type GlycemiaSlot = (typeof GLYCEMIA_SLOTS)[number];

/** The meals of the paper sheet, each read before and 2 h after. */
export const GLYCEMIA_MEALS = [
	{ meal: "breakfast", before: "fasting", after: "afterBreakfast" },
	{ meal: "lunch", before: "beforeLunch", after: "afterLunch" },
	{ meal: "dinner", before: "beforeDinner", after: "afterDinner" },
] as const;

export type GlycemiaDay = {
	id: string;
	day: string;
	note: string | null;
	appointmentId: string | null;
	updatedAt: string;
	createdBy: string | null;
} & Record<GlycemiaSlot, number | null>;

export const glycemiaKey = (patientId: string) => ["glycemia", patientId];

/** The usual targets, as on the sheet: before a meal ≤ 1,30, 2 h after ≤ 1,80; under 0,70 is a hypo. */
export const GLYCEMIA_HYPO = 0.7;
const isAfter = (slot: GlycemiaSlot) => slot.startsWith("after");
export const glycemiaTarget = (slot: GlycemiaSlot) => (isAfter(slot) ? 1.8 : 1.3);

export type GlycemiaLevel = "low" | "high" | "ok";
export function glycemiaLevel(slot: GlycemiaSlot, value: number | null): GlycemiaLevel | null {
	if (value === null) return null;
	if (value < GLYCEMIA_HYPO) return "low";
	return value > glycemiaTarget(slot) ? "high" : "ok";
}

/**
 * "1,20", "1.2" or "120" (mg/dL, divided by 100) → 1.2 g/L; "" → null;
 * anything else → undefined (not a reading).
 */
export function parseGlycemia(input: string): number | null | undefined {
	const text = input.trim().replace(",", ".");
	if (!text) return null;
	if (!/^\d{1,3}(\.\d{1,2})?$/.test(text)) return undefined;
	let value = Number(text);
	if (value >= 10) value /= 100;
	value = Math.round(value * 100) / 100;
	return value >= 0.1 && value <= 9.99 ? value : undefined;
}

/** 1.2 → "1,20" (fr) / "1.20". */
export const formatGlycemia = (value: number | null, locale: string) =>
	value === null ? "" : value.toLocaleString(locale === "ar" ? "fr" : locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
