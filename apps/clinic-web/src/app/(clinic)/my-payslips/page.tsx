import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { IconCheckCircle, IconReceipt, IconReceiptText, IconWallet } from "@/components/icons";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { pageTitle } from "@/i18n/titles";
import { getFormat } from "@/lib/get-format";
import { monthLabel, type MyPayslips, RUN_STATUS_TONE } from "@/lib/hr";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import { cn } from "@/lib/utils";
import { KpiCard } from "../_components/kpi-card";
import { PayslipButton } from "./payslip-button";

export const generateMetadata = () => pageTitle("myPayslips");

/** Mes bulletins: one's own payslips once their month is validated, with the year's totals. */
export default async function MyPayslipsPage() {
	const state = await getClinicState();
	if (state.status !== "signed-in") redirect("/login");
	const data = await apiGet<MyPayslips>("/payroll/mine");
	const t = await getTranslations("hr");
	const format = await getFormat();
	const { yearToDate: ytd } = data;
	const ytdLabel = t("mine.ytd", { year: ytd.year });

	return (
		<div className="grid gap-4">
			<header className="flex items-center gap-3">
				<span className="bg-brand flex size-9 items-center justify-center rounded-full text-white">
					<IconReceiptText className="size-4" />
				</span>
				<div>
					<h1 className="text-lg leading-tight font-semibold">{t("mine.title")}</h1>
					<p className="text-muted-foreground text-sm">{t("mine.subtitle")}</p>
				</div>
			</header>

			<div className="grid gap-3 sm:grid-cols-3">
				<KpiCard icon={IconWallet} tone={1} title={t("mine.net")} value={format.mad(ytd.net)} period={ytdLabel} />
				<KpiCard icon={IconCheckCircle} tone={2} title={t("mine.gross")} value={format.mad(ytd.gross)} period={ytdLabel} />
				<KpiCard icon={IconReceipt} title={t("mine.deductions")} value={format.mad(ytd.cnss + ytd.incomeTax)} period={ytdLabel} />
			</div>

			<section className={FRAME}>
				<div className={FRAME_HEADER}>
					<h2 className="text-sm font-medium">{t("mine.title")}</h2>
					<span className="text-muted-foreground text-xs tabular-nums">{data.payslips.length}</span>
				</div>
				<div className={SHEET}>
					{data.payslips.length === 0 ? (
						<div className="grid justify-items-center gap-1 px-4 py-12 text-center">
							<p className="text-sm font-medium">{t("mine.emptyTitle")}</p>
							<p className="text-muted-foreground text-sm">{t("mine.emptyHint")}</p>
						</div>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead className="ps-4">{t("mine.month")}</TableHead>
									<TableHead className="hidden text-end sm:table-cell">{t("mine.gross")}</TableHead>
									<TableHead className="hidden text-end md:table-cell">{t("mine.deductions")}</TableHead>
									<TableHead className="text-end">{t("mine.net")}</TableHead>
									<TableHead className="hidden sm:table-cell">{t("mine.status")}</TableHead>
									<TableHead className="w-12 pe-3" />
								</TableRow>
							</TableHeader>
							<TableBody>
								{data.payslips.map((p) => {
									const month = monthLabel(p.year, p.month, format.date);
									return (
										<TableRow key={p.id}>
											<TableCell className="ps-4 font-medium">{month}</TableCell>
											<TableCell className="hidden text-end whitespace-nowrap tabular-nums sm:table-cell">{format.mad(p.gross)}</TableCell>
											<TableCell className="text-muted-foreground hidden text-end whitespace-nowrap tabular-nums md:table-cell">
												{format.mad(p.cnss + p.incomeTax)}
											</TableCell>
											<TableCell className="text-end font-semibold whitespace-nowrap tabular-nums">{format.mad(p.net)}</TableCell>
											<TableCell className="hidden sm:table-cell">
												<span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", RUN_STATUS_TONE[p.status])}>
													{p.status === "paid" && p.paidOn
														? t("payroll.list.paidOn", { date: format.date(`${p.paidOn}T12:00:00`) })
														: t(`payroll.status.${p.status}`)}
												</span>
											</TableCell>
											<TableCell className="pe-3 text-end">
												<PayslipButton id={p.id} label={`${t("mine.view")} · ${month}`} />
											</TableCell>
										</TableRow>
									);
								})}
							</TableBody>
						</Table>
					)}
				</div>
			</section>
		</div>
	);
}
