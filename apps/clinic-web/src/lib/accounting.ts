/** Comptabilité (GET /accounting/visits): the visits of a period, one line each. */

import { moroccoDay } from "@cabinova/morocco-time";
import { HISTORY_PRESETS, type HistoryPreset, type PaymentMethod } from "@/lib/payments";

export const ACCOUNTING_SORTS = ["date", "name", "paid"] as const;
export type AccountingSort = (typeof ACCOUNTING_SORTS)[number];

export const ACCOUNTING_BALANCES = ["due", "settled"] as const;
export type AccountingBalance = (typeof ACCOUNTING_BALANCES)[number];

/** « À la mutuelle » : only the visits sent to the mutuelle (oui), or only those that were not (non). */
export const ACCOUNTING_SENT = ["oui", "non"] as const;
export type AccountingSent = (typeof ACCOUNTING_SENT)[number];

/** A visit whose acts are recorded. Amounts in centimes. */
export type AccountingLine = {
	/** The visit's charge. */
	id: string;
	patientId: string;
	firstName: string;
	lastName: string;
	fileNumber: number;
	coverage: string;
	insurer: string | null;
	startsAt: string;
	acts: { label: string; actId: string | null; quantity: number }[];
	/** What the patient owes for the visit: acts less reductions. */
	billed: number;
	/** Net paid for the visit (refunds taken off). */
	paid: number;
	due: number;
	/** The ways it was paid, each once. */
	methods: PaymentMethod[];
	/** « Facture » : a payment receipt of the visit was printed or saved. */
	invoiced: boolean;
	/** The visit goes to the mutuelle, as answered on the visit. */
	mutuelle: boolean;
	practitioner: string;
};

/** "Consultation", "ECG ×2" */
export const actName = (a: { label: string; quantity: number }) => (a.quantity > 1 ? `${a.label} ×${a.quantity}` : a.label);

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
	visits: AccountingLine[];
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

/** One or several: ?mutuelle=cnss,far (a coverage's name has no comma). */
export const pickedCoverages = (param: string | null | undefined) => (param ?? "").split(",").filter(Boolean);

/**
 * The page's filters, read from its URL (periode, du/au, espace, q,
 * mutuelle, mut, solde, tri, page), and the API query they make. Shared by the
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
	const coverages = pickedCoverages(one(params.mutuelle));
	const sent = ACCOUNTING_SENT.find((s) => s === one(params.mut)) ?? null;
	const balance = ACCOUNTING_BALANCES.find((b) => b === one(params.solde)) ?? null;
	const sort: AccountingSort = ACCOUNTING_SORTS.find((s) => s === one(params.tri)) ?? "date";
	const page = Math.max(1, Number(one(params.page)) || 1);

	const apiQuery = (extra: Record<string, string> = {}) => {
		const query = new URLSearchParams({ ...(range ?? presetPeriod(preset)), sort, ...extra });
		if (space) query.set("space", space);
		if (search) query.set("search", search);
		if (coverages.length) query.set("coverage", coverages.join(","));
		if (balance) query.set("balance", balance);
		if (sent) query.set("sentToMutuelle", sent === "oui" ? "yes" : "no");
		return query;
	};
	return { preset, range, space, search, coverages, sent, balance, sort, page, apiQuery };
}
