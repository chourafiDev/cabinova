import { getTranslations } from "next-intl/server";
import { IconMoney, IconReceipt, IconTag } from "@/components/icons";
import { pageTitle } from "@/i18n/titles";
import type { DueExpense, ExpensesPage as ExpensesData } from "@/lib/expenses";
import { getFormat } from "@/lib/get-format";
import { apiGet } from "@/lib/server-api";
import { KpiCard } from "../_components/kpi-card";
import { DuesList } from "./_components/dues-list";
import { ExpensesFilters } from "./_components/expenses-filters";
import { ExpensesTable, NewExpenseButton } from "./_components/expenses-table";
import { expensesSession } from "./_components/guard";
import { PageHeader } from "./_components/page-header";

export const generateMetadata = () => pageTitle("expenses");

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Charges: the months of recurring charges to record (when some are due),
 * then the charges paid, with filters and totals.
 */
export default async function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
	const { spaceName, multiSpace, spaces } = await expensesSession();
	const params = await searchParams;
	const one = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);
	const du = one(params.du);
	const au = one(params.au);
	const range = du && au && DAY.test(du) && DAY.test(au) && du <= au ? { from: du, to: au } : null;
	const filters = { q: one(params.q) ?? null, type: one(params.type) ?? null, space: one(params.espace) ?? null, range };
	const query = new URLSearchParams();
	if (filters.q) query.set("q", filters.q);
	if (filters.type) query.set("type", filters.type);
	if (filters.space) query.set("space", filters.space);
	if (range) {
		query.set("from", range.from);
		query.set("to", range.to);
	}
	const page = Math.max(1, Number(one(params.page)) || 1);
	query.set("page", String(page));
	const [data, dues] = await Promise.all([
		apiGet<ExpensesData>(`/expenses?${query}`),
		apiGet<DueExpense[]>("/recurring-expenses/dues"),
	]);
	const t = await getTranslations("expenses");
	const format = await getFormat();
	const filtered = !!(filters.q || filters.type || filters.space || range);
	const period = range ? format.period(range.from, range.to) : filtered ? t("kpi.filtered") : t("kpi.all");

	return (
		<div className="grid gap-4">
			<PageHeader
				icon={IconReceipt}
				title={t("title")}
				subtitle={t("subtitle.charges")}
				action={<NewExpenseButton types={data.types} spaceName={spaceName} />}
			/>
			{dues.length > 0 && <DuesList dues={dues} multiSpace={multiSpace} />}
			<ExpensesFilters filters={filters} types={data.types} spaces={multiSpace ? spaces : []} />
			<div className="grid gap-3 sm:grid-cols-3">
				<KpiCard icon={IconMoney} tone={4} title={t("kpi.total")} value={format.mad(data.totals.amount)} period={period} />
				<KpiCard icon={IconReceipt} tone={1} title={t("kpi.count")} value={format.number(data.totals.count)} period={period} />
				<KpiCard
					icon={IconTag}
					tone={3}
					title={t("kpi.top")}
					value={data.totals.top ? data.totals.top.name : t("kpi.none")}
					suffix={data.totals.top ? format.mad(data.totals.top.amount) : undefined}
					period={period}
					hint={t("kpi.topHint")}
				/>
			</div>
			<ExpensesTable data={data} filtered={filtered} spaceName={spaceName} multiSpace={multiSpace} />
		</div>
	);
}
