import { getTranslations } from "next-intl/server";
import { IconCalendarClock } from "@/components/icons";
import { pageTitle } from "@/i18n/titles";
import type { ExpenseTypeRow, RecurringExpense } from "@/lib/expenses";
import { apiGet } from "@/lib/server-api";
import { expensesSession } from "../_components/guard";
import { PageHeader } from "../_components/page-header";
import { RecurringManager } from "../_components/recurring-manager";

export const generateMetadata = () => pageTitle("recurringExpenses");

/** The charges that come back every month; their due months wait on the Charges page. */
export default async function RecurringExpensesPage() {
	const { spaceName, multiSpace } = await expensesSession();
	const [recurring, types] = await Promise.all([
		apiGet<RecurringExpense[]>("/recurring-expenses"),
		apiGet<ExpenseTypeRow[]>("/expense-types"),
	]);
	const t = await getTranslations("expenses");
	return (
		<div className="grid gap-4">
			<PageHeader icon={IconCalendarClock} title={t("recurringTitle")} subtitle={t("subtitle.recurring")} />
			<RecurringManager recurring={recurring} types={types} spaceName={spaceName} multiSpace={multiSpace} />
		</div>
	);
}
