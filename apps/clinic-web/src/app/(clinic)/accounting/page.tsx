import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
	IconCalculator,
	IconCheckCircle,
	IconChevronDown,
	IconChevronLeft,
	IconChevronRight,
	IconClock,
	IconUsers,
	IconWallet,
} from "@/components/icons";
import { ActBadges } from "@/components/act-badge";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { pageTitle } from "@/i18n/titles";
import { type Accounting, type AccountingSort, accountingFilters, actName } from "@/lib/accounting";
import { getFormat } from "@/lib/get-format";
import { coverageLabel } from "@/lib/patients";
import { can } from "@/lib/permissions";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import { spaceLabel } from "@/lib/spaces";
import { cn } from "@/lib/utils";
import { KpiCard } from "../_components/kpi-card";
import { AccountingFilters } from "./_components/accounting-filters";
import { ExportMenu } from "./_components/export-menu";

export const generateMetadata = () => pageTitle("accounting");

/**
 * Comptabilité: every visit of the period with its acts, what was paid and
 * how, its facture and its mutuelle, and the totals of the lines that match.
 * The responsible doctor's page (cashReports), like the Caisse's history.
 */
export default async function AccountingPage({ searchParams }: PageProps<"/accounting">) {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "cashReports")) notFound();
	const { spaces } = state.session;
	const params = await searchParams;
	const { preset, range, space, sort, page, apiQuery } = accountingFilters(params);
	const query = apiQuery({ page: String(page) });
	const data = await apiGet<Accounting>(`/accounting/visits?${query}`);

	const t = await getTranslations("accounting");
	const payments = await getTranslations("payments");
	const common = await getTranslations("common");
	const format = await getFormat();
	const { mad } = format;
	const label = range ? format.period(range.from, range.to) : payments(`presets.${preset}`).toLowerCase();
	const { totals } = data;
	const multiSpace = (spaces?.spaces.length ?? 0) > 1;

	/** This page's URL with some filters changed (the patient sheet closed). */
	const href = (changes: Record<string, string | null>) => {
		const next = new URLSearchParams();
		for (const [k, v] of Object.entries(params)) if (typeof v === "string" && k !== "patient") next.set(k, v);
		for (const [k, v] of Object.entries(changes)) {
			if (v === null) next.delete(k);
			else next.set(k, v);
		}
		if (next.get("page") === "1") next.delete("page");
		const qs = next.toString();
		return qs ? `/accounting?${qs}` : "/accounting";
	};

	/** The props of a column heading that sorts the table by `by`. */
	const sortProps = (by: AccountingSort, label: string) => ({
		href: href({ tri: by === "date" ? null : by, page: null }),
		active: sort === by,
		title: t("table.sortBy", { column: label.toLowerCase() }),
		label,
	});

	const rate = totals.billed > 0 ? Math.round((totals.paid / totals.billed) * 100) : null;

	return (
		<div className="grid gap-4">
			<header className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex items-center gap-3">
					<span className="bg-brand flex size-9 items-center justify-center rounded-full text-white">
						<IconCalculator className="size-4" />
					</span>
					<div>
						<h1 className="text-lg leading-tight font-semibold">{t("title")}</h1>
						<p className="text-muted-foreground text-sm">
							{t("subtitle")}
							{spaces && !space && !multiSpace && ` · ${spaceLabel(spaces.current)}`}
						</p>
					</div>
				</div>
				<ExportMenu />
			</header>

			<AccountingFilters preset={preset} range={range} spaces={spaces?.spaces ?? []} />

			<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
				<KpiCard
					icon={IconWallet}
					title={t("kpi.billed")}
					value={mad(totals.billed)}
					period={t("kpi.acts", { acts: mad(totals.acts), discount: mad(totals.discount) })}
					hint={t("kpi.billedHint")}
				/>
				<KpiCard
					icon={IconCheckCircle}
					title={t("kpi.paid")}
					value={mad(totals.paid)}
					period={rate === null ? label : t("kpi.rate", { rate })}
					hint={t("kpi.paidHint")}
				/>
				<KpiCard
					icon={IconClock}
					tone={totals.due > 0 ? 4 : undefined}
					title={t("kpi.due")}
					value={mad(totals.due)}
					period={t("kpi.patientsDue", { count: totals.patientsDue })}
					hint={t("kpi.dueHint")}
				/>
				<KpiCard
					icon={IconUsers}
					title={t("kpi.patients")}
					value={totals.patients}
					period={t("kpi.visits", { count: totals.visits })}
					hint={t("kpi.patientsHint")}
				/>
			</div>

			<section className={FRAME}>
				<div className={FRAME_HEADER}>
					<h2 className="text-sm font-medium">{t("table.title")}</h2>
					<span className="text-muted-foreground text-xs">
						{t("table.count", { count: totals.visits })} · {label}
					</span>
				</div>
				<div className={SHEET}>
					{data.visits.length === 0 ? (
						<p className="text-muted-foreground px-4 py-12 text-center text-sm">{t("table.empty")}</p>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<SortHead {...sortProps("date", t("table.date"))} />
									<SortHead {...sortProps("name", t("table.patient"))} ascending />
									<TableHead>{t("table.act")}</TableHead>
									<SortHead {...sortProps("paid", t("table.paid"))} className="text-end" />
									<TableHead>{t("table.coverage")}</TableHead>
									<TableHead>{t("table.invoice")}</TableHead>
									<TableHead>{t("table.mutuelleStatus")}</TableHead>
									<TableHead>{t("table.method")}</TableHead>
									<TableHead>{t("table.practitioner")}</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{data.visits.map((v) => {
									const patient = `${v.lastName} ${v.firstName}`;
									return (
										<TableRow key={v.id}>
											<TableCell className="whitespace-nowrap tabular-nums">
												{format.date(v.startsAt, { day: "numeric", month: "short", year: "numeric" })}
											</TableCell>
											<TableCell>
												{/* Opens the patient's file (with its account) over the page. */}
												<Link href={href({ patient: v.patientId })} scroll={false} className="font-medium whitespace-nowrap hover:underline">
													{patient}
												</Link>
											</TableCell>
											<TableCell>
												<ActBadges acts={v.acts.map((a) => ({ name: actName(a), actId: a.actId }))} />
											</TableCell>
											<TableCell className="text-end whitespace-nowrap tabular-nums">
												<span className="font-medium">{mad(v.paid)}</span>
												{v.due > 0 && (
													<div className="text-destructive text-xs">{t("table.remaining", { amount: mad(v.due) })}</div>
												)}
											</TableCell>
											<TableCell>
												{v.coverage === "none" ? (
													<span className="text-muted-foreground">{common("coverage.none")}</span>
												) : v.coverage === "private" && v.insurer ? (
													v.insurer
												) : (
													coverageLabel(v.coverage, common)
												)}
											</TableCell>
											<TableCell>
												<YesNo value={v.invoiced} label={t(v.invoiced ? "yes" : "no")} />
											</TableCell>
											<TableCell>
												<YesNo value={v.mutuelle} label={t(v.mutuelle ? "yes" : "no")} />
											</TableCell>
											<TableCell className="whitespace-nowrap">
												{v.methods.length > 0 ? (
													v.methods.map((m) => payments(`methods.${m}`)).join(" + ")
												) : (
													<span className="text-muted-foreground rounded-full border border-dashed px-2 py-0.5 text-xs italic">
														{t(v.due > 0 ? "table.unpaid" : "table.nothingDue")}
													</span>
												)}
											</TableCell>
											<TableCell className="whitespace-nowrap">{v.practitioner}</TableCell>
										</TableRow>
									);
								})}
							</TableBody>
							{/* The totals of every visit that matches, not only this page. */}
							<TableFooter>
								<TableRow className="font-medium">
									<TableCell colSpan={3}>{t("table.total")}</TableCell>
									<TableCell className="text-end whitespace-nowrap tabular-nums">
										{mad(totals.paid)}
										{totals.due > 0 && (
											<div className="text-destructive text-xs">{t("table.remaining", { amount: mad(totals.due) })}</div>
										)}
									</TableCell>
									<TableCell colSpan={5} />
								</TableRow>
							</TableFooter>
						</Table>
					)}
				</div>
			</section>

			{data.pageCount > 1 && (
				<nav className="flex items-center justify-end gap-2 text-sm" aria-label={common("pagination.label")}>
					<span className="text-muted-foreground me-2">
						{common("pagination.page", { page, total: data.pageCount })}
					</span>
					<Button
						asChild
						variant="outline"
						size="sm"
						aria-disabled={page <= 1}
						className={cn(page <= 1 && "pointer-events-none opacity-50")}
					>
						<Link href={href({ page: String(page - 1) })}>
							<IconChevronLeft className="rtl:rotate-180" /> {common("pagination.previous")}
						</Link>
					</Button>
					<Button
						asChild
						variant="outline"
						size="sm"
						aria-disabled={page >= data.pageCount}
						className={cn(page >= data.pageCount && "pointer-events-none opacity-50")}
					>
						<Link href={href({ page: String(page + 1) })}>
							{common("pagination.next")} <IconChevronRight className="rtl:rotate-180" />
						</Link>
					</Button>
				</nav>
			)}
		</div>
	);
}

/** Oui (green) or Non (red). */
function YesNo({ value, label }: { value: boolean; label: string }) {
	return (
		<StatusPill tone={value ? "success" : "danger"}>{label}</StatusPill>
	);
}

/** A column heading that sorts the table (dates and figures from the latest or largest, names from A). */
function SortHead({
	href,
	active,
	title,
	label,
	ascending,
	className,
}: {
	href: string;
	active: boolean;
	title: string;
	label: string;
	ascending?: boolean;
	className?: string;
}) {
	return (
		<TableHead className={className} aria-sort={active ? (ascending ? "ascending" : "descending") : undefined}>
			<Link
				href={href}
				scroll={false}
				title={title}
				className={cn("hover:text-foreground inline-flex items-center gap-0.5", active && "text-foreground font-semibold")}
			>
				{label}
				{active && <IconChevronDown className={cn("size-3.5", ascending && "rotate-180")} />}
			</Link>
		</TableHead>
	);
}
