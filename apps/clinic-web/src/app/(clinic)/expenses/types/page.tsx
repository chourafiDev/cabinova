import { getTranslations } from "next-intl/server";
import { IconTag } from "@/components/icons";
import { pageTitle } from "@/i18n/titles";
import type { ExpenseTypeRow } from "@/lib/expenses";
import { apiGet } from "@/lib/server-api";
import { expensesSession } from "../_components/guard";
import { PageHeader } from "../_components/page-header";
import { TypesManager } from "../_components/types-manager";

export const generateMetadata = () => pageTitle("expenseTypes");

/** The cabinet's one list of charge types. */
export default async function ExpenseTypesPage() {
	await expensesSession();
	const types = await apiGet<ExpenseTypeRow[]>("/expense-types");
	const t = await getTranslations("expenses");
	return (
		<div className="grid gap-4">
			<PageHeader icon={IconTag} title={t("typesTitle")} subtitle={t("subtitle.types")} />
			<TypesManager types={types} />
		</div>
	);
}
