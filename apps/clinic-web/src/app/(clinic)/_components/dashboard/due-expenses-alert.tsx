import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { IconArrowRight, IconReceipt } from "@/components/icons";
import type { DueExpense } from "@/lib/expenses";
import { getFormat } from "@/lib/get-format";

/** How many charges are named in the banner before « +N ». */
const SHOWN = 3;

/**
 * Top of the dashboard: recurring charges (loyer, CNSS…) whose month is due
 * and not recorded yet, from GET /recurring-expenses/dues. Hidden when
 * every month is paid; leads to Charges du cabinet, where each is recorded.
 */
export async function DueExpensesAlert({ dues }: { dues: DueExpense[] }) {
	if (dues.length === 0) return null;
	const t = await getTranslations("dashboard.dueExpenses");
	const format = await getFormat();
	// « décembre 2026 »: the month, not a day (noon UTC stays in that month everywhere).
	const monthName = new Intl.DateTimeFormat(await getLocale(), { month: "long", year: "numeric", timeZone: "UTC" });
	const total = dues.reduce((sum, d) => sum + d.amount, 0);
	const late = dues.some((d) => d.late);
	const names = dues
		.slice(0, SHOWN)
		.map((d) => `${d.type} (${monthName.format(new Date(`${d.month}-01T12:00:00Z`))})`);

	return (
		<div
			role="status"
			className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
		>
			<span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900">
				<IconReceipt className="size-4" />
			</span>
			<div className="grid min-w-0 flex-1 gap-0.5">
				<p className="font-medium">
					{t(late ? "titleLate" : "title", { count: dues.length })} ·{" "}
					<span className="tabular-nums">{format.mad(total)}</span>
				</p>
				<p className="truncate text-xs opacity-90">
					{names.join(", ")}
					{dues.length > SHOWN && ` ${t("more", { count: dues.length - SHOWN })}`}
				</p>
			</div>
			<Link
				href="/expenses"
				className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-amber-900 px-3 text-xs font-medium text-amber-50 transition-colors hover:bg-amber-800 dark:bg-amber-200 dark:text-amber-950 dark:hover:bg-amber-100"
			>
				{t("action")} <IconArrowRight className="size-3.5 rtl:rotate-180" />
			</Link>
		</div>
	);
}
