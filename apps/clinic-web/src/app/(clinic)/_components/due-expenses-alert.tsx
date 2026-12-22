import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { IconArrowRight, IconReceipt } from "@/components/icons";
import type { DueExpense } from "@/lib/expenses";
import { getFormat } from "@/lib/get-format";

/**
 * Top of the whole app (sidebar included): recurring charges (loyer, CNSS…) whose month is due
 * and not recorded yet, from GET /recurring-expenses/dues. Hidden when
 * every month is paid; leads to Charges du cabinet, where each is recorded.
 */
export async function DueExpensesAlert({ dues }: { dues: DueExpense[] }) {
	if (dues.length === 0) return null;
	const t = await getTranslations("dashboard.dueExpenses");
	const format = await getFormat();
	const total = dues.reduce((sum, d) => sum + d.amount, 0);
	const late = dues.some((d) => d.late);

	return (
		// Fixed over the whole app, sidebar included, on every page: 1.75rem high,
		// the layout's --top-bar moves the sidebar and the page below it.
		<div
			role="status"
			className="fixed inset-x-0 top-0 z-30 flex h-7 items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
		>
			<IconReceipt className="size-3.5 shrink-0" />
			<p className="min-w-0 flex-1 truncate">
				<span className="font-medium">{t(late ? "titleLate" : "title", { count: dues.length })}</span>
				{" · "}
				<span className="font-medium tabular-nums">{format.mad(total)}</span>
			</p>
			<Link
				href="/expenses"
				className="inline-flex h-5 shrink-0 items-center gap-1 rounded bg-amber-900 px-2 text-[11px] font-medium text-amber-50 transition-colors hover:bg-amber-800 dark:bg-amber-200 dark:text-amber-950 dark:hover:bg-amber-100"
			>
				{t("action")} <IconArrowRight className="size-3 rtl:rotate-180" />
			</Link>
		</div>
	);
}
