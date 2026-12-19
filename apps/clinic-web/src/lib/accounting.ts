/** Comptabilité (GET /accounting/patients): each patient's visits in a period. */

import { moroccoDay } from "@cabinova/morocco-time";
import { HISTORY_PRESETS, type HistoryPreset } from "@/lib/payments";

export const ACCOUNTING_SORTS = ["due", "billed", "paid", "visits", "last", "name"] as const;
export type AccountingSort = (typeof ACCOUNTING_SORTS)[number];

export const ACCOUNTING_BALANCES = ["due", "settled"] as const;
export type AccountingBalance = (typeof ACCOUNTING_BALANCES)[number];

export const COVERAGES = ["cnss", "cnops", "amo_tadamon", "far", "private", "none"] as const;
export type Coverage = (typeof COVERAGES)[number];

export type AccountingLine = {
	id: string;
	firstName: string;
	lastName: string;
	fileNumber: number;
	coverage: Coverage;
	insurer: string | null;
	phone: string | null;
	visits: number;
	/** Visits sent to the mutuelle. */
	mutuelleVisits: number;
	/** The acts' price, before the reductions (centimes). */
	acts: number;
	discount: number;
	/** What the patient owes for the visits: acts less reductions. */
	billed: number;
	/** Net paid for these visits (refunds taken off). */
	paid: number;
	/** Still owed; an overpaid visit doesn't offset another's debt. */
	due: number;
	lastVisit: string;
};

export type Accounting = {
	period: { from: string; to: string };
	totals: {
		patients: number;
		patientsDue: number;
		visits: number;
		acts: number;
		discount: number;
		billed: number;
		paid: number;
		due: number;
	};
	patients: AccountingLine[];
	page: number;
	pageCount: number;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const addDays = (day: string, n: number) =>
	new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** A preset's days, ending today (Morocco). */
export const presetPeriod = (preset: HistoryPreset) => {
	const to = moroccoDay();
	const from =
		preset === "jour" ? to : preset === "7j" ? addDays(to, -6) : preset === "mois" ? `${to.slice(0, 8)}01` : addDays(to, -29);
	return { from, to };
};

/**
 * The page's filters, read from its URL (periode, du/au, espace, q,
 * mutuelle, solde, tri, page), and the API query they make. Shared by the
 * page, its PDF and its Excel export, so all three show the same lines.
 */
export function accountingFilters(params: Record<string, string | string[] | undefined>) {
	const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
	const preset = HISTORY_PRESETS.find((p) => p.key === one(params.periode))?.key ?? "mois";
	const du = one(params.du);
	const au = one(params.au);
	const range = du && au && DAY.test(du) && DAY.test(au) && du <= au ? { from: du, to: au } : null;
	const space = one(params.espace) ?? null;
	const search = one(params.q)?.trim() ?? "";
	// One or several: ?mutuelle=cnss,far (kept in the list's order).
	const picked = (one(params.mutuelle) ?? "").split(",");
	const coverages = COVERAGES.filter((c) => picked.includes(c));
	const balance = ACCOUNTING_BALANCES.find((b) => b === one(params.solde)) ?? null;
	const sort: AccountingSort = ACCOUNTING_SORTS.find((s) => s === one(params.tri)) ?? "due";
	const page = Math.max(1, Number(one(params.page)) || 1);

	const apiQuery = (extra: Record<string, string> = {}) => {
		const query = new URLSearchParams({ ...(range ?? presetPeriod(preset)), sort, ...extra });
		if (space) query.set("space", space);
		if (search) query.set("search", search);
		if (coverages.length) query.set("coverage", coverages.join(","));
		if (balance) query.set("balance", balance);
		return query;
	};
	return { preset, range, space, search, coverages, balance, sort, page, apiQuery };
}
