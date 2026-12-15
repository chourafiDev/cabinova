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
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { pageTitle } from "@/i18n/titles";
import { type Accounting, type AccountingSort, accountingFilters } from "@/lib/accounting";
import { getFormat } from "@/lib/get-format";
import { formatFileNumber } from "@/lib/patients";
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
 * Comptabilité: every patient seen in the period with what they were billed,
 * paid and still owe, and the totals of the lines that match the filters.
 * The responsible doctor's page (cashReports), like the Caisse's history.
 */
export default async function AccountingPage({ searchParams }: PageProps<"/accounting">) {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "cashReports")) notFound();
	const { spaces } = state.session;
	const params = await searchParams;
	const { preset, range, space, sort, page, apiQuery } = accountingFilters(params);
	const query = apiQuery({ page: String(page) });
	const data = await apiGet<Accounting>(`/accounting/patients?${query}`);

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
		href: href({ tri: by === "due" ? null : by, page: null }),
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
						{t("table.count", { count: totals.patients })} · {label}
					</span>
				</div>
				<div className={SHEET}>
					{data.patients.length === 0 ? (
						<p className="text-muted-foreground px-4 py-12 text-center text-sm">{t("table.empty")}</p>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<SortHead {...sortProps("name", t("table.patient"))} />
									<TableHead className="hidden lg:table-cell">{t("table.coverage")}</TableHead>
									<SortHead {...sortProps("visits", t("table.visits"))} className="text-end" />
									<TableHead className="hidden text-end xl:table-cell">{t("table.acts")}</TableHead>
									<TableHead className="hidden text-end xl:table-cell">{t("table.discount")}</TableHead>
									<SortHead {...sortProps("billed", t("table.billed"))} className="text-end" />
									<SortHead {...sortProps("paid", t("table.paid"))} className="text-end" />
									<SortHead {...sortProps("due", t("table.due"))} className="text-end" />
									<SortHead {...sortProps("last", t("table.last"))} className="hidden text-end md:table-cell" />
								</TableRow>
							</TableHeader>
							<TableBody>
								{data.patients.map((p) => (
									<TableRow key={p.id}>
										<TableCell>
											{/* Opens the patient's file (with its account) over the page. */}
											<Link href={href({ patient: p.id })} scroll={false} className="group grid">
												<span className="font-medium group-hover:underline">
													{p.lastName} {p.firstName}
												</span>
												<span className="text-muted-foreground text-xs tabular-nums">
													{formatFileNumber(p.fileNumber)}
												</span>
											</Link>
										</TableCell>
										<TableCell className="hidden lg:table-cell">
											{p.coverage === "none" ? (
												<span className="text-muted-foreground">{common("coverage.none")}</span>
											) : (
												<span>{p.coverage === "private" && p.insurer ? p.insurer : common(`coverage.${p.coverage}`)}</span>
											)}
										</TableCell>
										<TableCell className="text-end tabular-nums">
											{p.visits}
											{p.mutuelleVisits > 0 && (
												<div className="text-muted-foreground text-xs whitespace-nowrap">
													{t("table.mutuelleVisits", { count: p.mutuelleVisits })}
												</div>
											)}
										</TableCell>
										<TableCell className="hidden text-end whitespace-nowrap tabular-nums xl:table-cell">
											{mad(p.acts)}
										</TableCell>
										<TableCell className="text-muted-foreground hidden text-end whitespace-nowrap tabular-nums xl:table-cell">
											{p.discount > 0 ? `−${mad(p.discount)}` : "—"}
										</TableCell>
										<TableCell className="text-end font-medium whitespace-nowrap tabular-nums">{mad(p.billed)}</TableCell>
										<TableCell className="text-end whitespace-nowrap tabular-nums">{mad(p.paid)}</TableCell>
										<TableCell className="text-end whitespace-nowrap tabular-nums">
											{p.due > 0 ? (
												<span className="text-destructive font-semibold">{mad(p.due)}</span>
											) : (
												<span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
													{t("table.settled")}
												</span>
											)}
										</TableCell>
										<TableCell className="text-muted-foreground hidden text-end whitespace-nowrap tabular-nums md:table-cell">
											{format.date(p.lastVisit, { day: "numeric", month: "short", year: "numeric" })}
										</TableCell>
									</TableRow>
								))}
							</TableBody>
							{/* The totals of every patient that matches, not only this page. */}
							<TableFooter>
								<TableRow className="font-medium">
									<TableCell>{t("table.total")}</TableCell>
									<TableCell className="hidden lg:table-cell" />
									<TableCell className="text-end tabular-nums">{totals.visits}</TableCell>
									<TableCell className="hidden text-end whitespace-nowrap tabular-nums xl:table-cell">
										{mad(totals.acts)}
									</TableCell>
									<TableCell className="hidden text-end whitespace-nowrap tabular-nums xl:table-cell">
										{totals.discount > 0 ? `−${mad(totals.discount)}` : "—"}
									</TableCell>
									<TableCell className="text-end whitespace-nowrap tabular-nums">{mad(totals.billed)}</TableCell>
									<TableCell className="text-end whitespace-nowrap tabular-nums">{mad(totals.paid)}</TableCell>
									<TableCell className={cn("text-end whitespace-nowrap tabular-nums", totals.due > 0 && "text-destructive")}>
										{mad(totals.due)}
									</TableCell>
									<TableCell className="hidden md:table-cell" />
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

/** A column heading that sorts the table (the figures from the largest). */
function SortHead({
	href,
	active,
	title,
	label,
	className,
}: {
	href: string;
	active: boolean;
	title: string;
	label: string;
	className?: string;
}) {
	return (
		<TableHead className={className} aria-sort={active ? "descending" : undefined}>
			<Link
				href={href}
				scroll={false}
				title={title}
				className={cn("hover:text-foreground inline-flex items-center gap-0.5", active && "text-foreground font-semibold")}
			>
				{label}
				{active && <IconChevronDown className="size-3.5" />}
			</Link>
		</TableHead>
	);
}
