"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconPrinter, IconSpinner, IconTable } from "@/components/icons";
import { usePrintDialog } from "@/components/print-dialog";
import { Button } from "@/components/ui/button";
import { type Accounting, accountingFilters } from "@/lib/accounting";
import { api } from "@/lib/api-client";
import { formatFileNumber } from "@/lib/patients";
import { useFormat } from "@/lib/use-format";
import { download, XLSX_TYPE, xlsx } from "@/lib/xlsx";

/**
 * « Exporter en PDF » and « Exporter en Excel »: the lines the filters give, all of them (not only this
 * page). PDF opens the print dialog (Enregistrer / Imprimer); Excel
 * downloads a .xlsx with the amounts as numbers.
 */
export function ExportMenu() {
	const t = useTranslations("accounting");
	const common = useTranslations("common");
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
			const data = await api<Accounting>(`/accounting/patients?${filters.apiQuery({ all: "1" })}`);
			const money = (centimes: number) => centimes / 100;
			const day = (iso: string) => format.date(iso, { day: "2-digit", month: "2-digit", year: "numeric" });
			const rows = data.patients.map((p) => [
				formatFileNumber(p.fileNumber),
				p.lastName,
				p.firstName,
				p.coverage === "private" && p.insurer ? p.insurer : common(`coverage.${p.coverage}`),
				p.phone,
				p.visits,
				p.mutuelleVisits,
				money(p.acts),
				money(p.discount),
				money(p.billed),
				money(p.paid),
				money(p.due),
				day(p.lastVisit),
			]);
			const { totals } = data;
			rows.push([
				t("table.total"),
				t("table.count", { count: totals.patients }),
				null,
				null,
				null,
				totals.visits,
				null,
				money(totals.acts),
				money(totals.discount),
				money(totals.billed),
				money(totals.paid),
				money(totals.due),
				null,
			]);
			const bytes = xlsx(
				t("title"),
				[
					{ header: t("export.fileNumber"), width: 10 },
					{ header: t("export.lastName"), width: 18 },
					{ header: t("export.firstName"), width: 16 },
					{ header: t("table.coverage"), width: 18 },
					{ header: t("export.phone"), width: 14 },
					{ header: t("table.visits"), width: 9 },
					{ header: t("export.mutuelleVisits"), width: 12 },
					{ header: `${t("table.acts")} (MAD)`, width: 13, money: true },
					{ header: `${t("table.discount")} (MAD)`, width: 13, money: true },
					{ header: `${t("table.billed")} (MAD)`, width: 13, money: true },
					{ header: `${t("table.paid")} (MAD)`, width: 13, money: true },
					{ header: `${t("table.due")} (MAD)`, width: 13, money: true },
					{ header: t("table.last"), width: 14 },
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
