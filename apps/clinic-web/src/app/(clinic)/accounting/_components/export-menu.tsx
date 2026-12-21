"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconPrinter, IconSpinner, IconTable } from "@/components/icons";
import { usePrintDialog } from "@/components/print-dialog";
import { Button } from "@/components/ui/button";
import { type Accounting, accountingFilters, actName } from "@/lib/accounting";
import { api } from "@/lib/api-client";
import { coverageLabel } from "@/lib/patients";
import { useFormat } from "@/lib/use-format";
import { download, XLSX_TYPE, xlsx, type XlsxCell } from "@/lib/xlsx";

/**
 * « Exporter en PDF » and « Exporter en Excel »: the lines the filters give, all of them (not only this
 * page). PDF opens the print dialog (Enregistrer / Imprimer); Excel
 * downloads a .xlsx with the amounts as numbers.
 */
export function ExportMenu() {
	const t = useTranslations("accounting");
	const common = useTranslations("common");
	const payments = useTranslations("payments");
	const params = useSearchParams();
	const format = useFormat();
	const openPrint = usePrintDialog();
	const [busy, setBusy] = useState(false);

	const pdf = () => {
		const next = new URLSearchParams(params.toString());
		next.delete("patient");
		next.delete("page");
		const qs = next.toString();
		openPrint(qs ? `/comptabilite?${qs}` : "/comptabilite");
	};

	const excel = async () => {
		setBusy(true);
		try {
			const filters = accountingFilters(Object.fromEntries(params.entries()));
			const data = await api<Accounting>(`/accounting/visits?${filters.apiQuery({ all: "1" })}`);
			const money = (centimes: number) => centimes / 100;
			const day = (iso: string) => format.date(iso, { day: "2-digit", month: "2-digit", year: "numeric" });
			const rows: XlsxCell[][] = data.visits.map((v) => [
				day(v.startsAt),
				`${v.lastName} ${v.firstName}`,
				v.acts.map(actName).join(", "),
				money(v.paid),
				v.coverage === "private" && v.insurer ? v.insurer : coverageLabel(v.coverage, common),
				t(v.invoiced ? "yes" : "no"),
				t(v.mutuelle ? "yes" : "no"),
				v.methods.map((m) => payments(`methods.${m}`)).join(" + "),
				v.practitioner,
			]);
			const { totals } = data;
			rows.push([
				t("table.total"),
				t("table.count", { count: totals.visits }),
				null,
				money(totals.paid),
				null,
				null,
				null,
				null,
				null,
			]);
			const bytes = xlsx(
				t("title"),
				[
					{ header: t("table.date"), width: 13 },
					{ header: t("table.patient"), width: 28 },
					{ header: t("table.act"), width: 34 },
					{ header: `${t("table.paid")} (MAD)`, width: 18, money: true },
					{ header: t("table.coverage"), width: 18 },
					{ header: t("table.invoice"), width: 10 },
					{ header: t("table.mutuelleStatus"), width: 20 },
					{ header: t("table.method"), width: 20 },
					{ header: t("table.practitioner"), width: 24 },
				],
				rows,
				{ boldLast: true },
			);
			download(bytes, `${t("title")} ${data.period.from}_${data.period.to}.xlsx`, XLSX_TYPE);
		} catch {
			toast.error(t("export.failed"));
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="flex flex-wrap items-center gap-2">
			<Button variant="highlight" size="sm" onClick={pdf}>
				<IconPrinter /> {t("export.pdf")}
			</Button>
			<Button variant="highlight" size="sm" onClick={() => void excel()} disabled={busy}>
				{busy ? <IconSpinner className="animate-spin" /> : <IconTable />} {t("export.excel")}
			</Button>
		</div>
	);
}
