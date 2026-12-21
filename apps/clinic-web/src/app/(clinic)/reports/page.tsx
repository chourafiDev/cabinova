import { moroccoDay } from "@cabinova/morocco-time";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { IconCalendarRemove, IconChart, IconReceipt, IconStethoscope, IconUserAdd, IconUsers, IconWallet } from "@/components/icons";
import { ActBadge } from "@/components/act-badge";
import { EmptyValue } from "@/components/empty-value";
import { pageTitle } from "@/i18n/titles";
import { coverageLabel, sourceLabel } from "@/lib/patients";
import { getFormat } from "@/lib/get-format";
import {
	DEFAULT_PRESET,
	PRESETS,
	type PresetKey,
	type Report,
} from "@/lib/reports";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import { spaceLabel } from "@/lib/spaces";
import { AffluenceHeatmap } from "./_components/affluence-heatmap";
import { Bars } from "./_components/bars";
import { ChartPanel } from "./_components/chart-panel";
import { Panel } from "./_components/panel";
import { ReportsFilters } from "./_components/reports-filters";
import { ReportsShell } from "./_components/reports-shell";
import { ReportsTabs } from "./_components/reports-tabs";
import { ResultChart, ResultTable } from "./_components/result-chart";
import { RevenueChart, RevenueTable } from "./_components/revenue-chart";
import { SeriesChart, SeriesTable } from "./_components/series-chart";
import { KpiCard } from "../_components/kpi-card";
import { cn } from "@/lib/utils";
import { can } from "@/lib/permissions";
import type { PeriodResult } from "@/lib/expenses";

export const generateMetadata = () => pageTitle("reports");

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const addDays = (day: string, n: number) =>
	new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const span = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
/** Rate change in points, e.g. 8 % → 5 % = -3 pts. */
const points = (now: number | null, before: number | null) =>
	now === null || before === null ? null : Math.round(now - before);

/** The period from the URL: a preset (default 30 days to today) or ?du=&au= (a year at most). */
function periodOf(params: Record<string, string | string[] | undefined>) {
	const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
	const from = one(params.du);
	const to = one(params.au);
	if (from && to && DAY.test(from) && DAY.test(to) && span(from, to) >= 1 && span(from, to) <= 366) {
		return { preset: null, from, to };
	}
	const preset = PRESETS.find((p) => p.key === one(params.periode)) ?? PRESETS.find((p) => p.key === DEFAULT_PRESET)!;
	const end = moroccoDay();
	return { preset: preset.key as PresetKey, from: addDays(end, 1 - preset.days), to: end };
}

/** Statistiques: what the agenda says about a period, for the responsible doctor and the doctors. */
export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "reports")) notFound();
	const { user } = state.session;
	const params = await searchParams;
	const { preset, from, to } = periodOf(params);
	const query = new URLSearchParams({ from, to });
	for (const [param, key] of [
		["espace", "space"],
		["medecin", "practitioner"],
	] as const) {
		const v = params[param];
		if (typeof v === "string" && v) query.set(key, v);
	}
	const report = await apiGet<Report>(`/reports?${query}`);
	// Résultat (encaissé − charges): for whoever manages the charges.
	const resultQuery = new URLSearchParams({ from, to });
	if (query.get("space")) resultQuery.set("space", query.get("space")!);
	const result = can(user, "expenses") ? await apiGet<PeriodResult>(`/reports/result?${resultQuery}`) : null;
	const x = await getTranslations("expenses.result");
	const { activity, patients, period } = report;
	const t = activity.totals;
	const { revenue, affluence } = report;
	const m = await getTranslations("reports");
	const common = await getTranslations("common");
	const methods = await getTranslations("payments.methods");
	const format = await getFormat();
	// Under every card: the period its figure covers.
	const periodText = format.period(report.period.from, report.period.to);
	const { mad, rate: formatRate } = format;
	const weekdays = format.weekdays("short");
	const days = (count: number) => m("overview.days", { count });
	const seenTotal = patients.sex.male + patients.sex.female;
	const empty = t.appointments + t.cancelled === 0;
	const bucketName = m(`buckets.${period.bucket}`);
	const space = report.filters.space && report.filters.spaces.find((s) => s.id === report.filters.space);
	const series = activity.series;
	const busiest = affluence.heatmap.reduce<(typeof affluence.heatmap)[number] | null>(
		(top, c) => (c.count > (top?.count ?? 0) ? c : top),
		null,
	);
	const median = affluence.leadTimes.median;
	const leadTotal = affluence.leadTimes.buckets.reduce((sum, b) => sum + b.count, 0);

	const tabs = [
		{
			key: "overview",
			label: m("tabs.overview"),
			content: (
				<div className="grid items-stretch gap-4 lg:grid-cols-3">
					<ChartPanel
						title={m("overview.activity")}
						description={m("overview.appointments", { count: t.appointments })}
						className="lg:col-span-2"
						chart={
							<SeriesChart
								series={series}
								bucket={period.bucket}
								keys={["completed", "pending", "noShow", "cancelled"]}
								totals={t}
							/>
						}
						table={
							<SeriesTable
								series={series}
								bucket={period.bucket}
								keys={["completed", "pending", "noShow", "cancelled"]}
								label={bucketName}
							/>
						}
					/>
					<Panel title={m("overview.keyPoints")}>
						<dl className="divide-y text-sm">
							{(
								[
									[m("overview.cancellationRate"), formatRate(t.cancellationRate)],
									busiest && [m("overview.peakHour"), m("overview.peakValue", { day: weekdays[busiest.weekday - 1], hour: busiest.hour })],
									median !== null && [
										m("overview.leadTime"),
										median === 0 ? m("overview.sameDay") : days(median),
									],
									revenue && [m("overview.outstanding"), mad(revenue.outstanding.amount)],
								].filter(Boolean) as [string, string][]
							).map(([label, value]) => (
								<div key={label} className="flex items-baseline justify-between gap-3 py-3 first:pt-0 last:pb-0">
									<dt className="text-muted-foreground">{label}</dt>
									<dd className="font-medium whitespace-nowrap tabular-nums">{value}</dd>
								</div>
							))}
						</dl>
					</Panel>
					<div className="grid items-stretch gap-4 lg:col-span-3 lg:grid-cols-2">
						<Panel title={m("overview.byMotif")} description={m("overview.byMotifHint")}>
							<Bars
								rows={report.motifs.map((x) => ({ key: x.label, label: x.label, value: x.count }))}
								total={report.motifs.reduce((sum, x) => sum + x.count, 0)}
								empty={m("overview.noMotifs")}
							/>
						</Panel>
						<Panel title={m("overview.medicines")} description={m("overview.medicinesHint")}>
							<Bars
								rows={report.medicines.map((x) => ({
									key: x.label,
									label: x.label,
									detail: m("overview.patients", { count: x.patients }),
									value: x.count,
								}))}
								empty={m("overview.noMedicines")}
							/>
						</Panel>
					</div>
				</div>
			),
		},
		...(revenue
			? [
					{
						key: "revenue",
						label: m("tabs.revenue"),
						content: (
							<>
								<ChartPanel
									title={m("revenue.received")}
									description={
										[
											revenue.totals.refunded > 0 && m("revenue.refunded", { amount: mad(revenue.totals.refunded) }),
											revenue.outstanding.amount > 0 && m("revenue.outstanding", { amount: mad(revenue.outstanding.amount) }),
										]
											.filter(Boolean)
											.join(" · ") || undefined
									}
									chart={<RevenueChart series={revenue.series} bucket={period.bucket} />}
									table={<RevenueTable series={revenue.series} bucket={period.bucket} />}
								/>
								<div className={cn("grid items-start gap-4", revenue.byAct.length > 0 && "lg:grid-cols-2")}>
									<Panel title={m("revenue.byMethod")}>
										<Bars
											rows={revenue.byMethod.map((x) => ({ key: x.method, label: methods(x.method), value: x.net }))}
											format={mad}
											total={revenue.totals.net}
											empty={m("revenue.noPayments")}
										/>
									</Panel>
									{revenue.byAct.length > 0 && (
										<Panel title={m("revenue.byAct")}>
											<Bars
												rows={revenue.byAct.map((a) => ({ key: a.label, label: <ActBadge name={a.label} />, detail: `× ${a.count}`, value: a.amount }))}
												format={mad}
											/>
										</Panel>
									)}
								</div>
							</>
						),
					},
				]
			: []),
		{
			key: "patients",
			label: m("tabs.patients"),
			content: (
				<>
					<ChartPanel
						title={m("patients.seen")}
						chart={
							<SeriesChart
								series={series}
								bucket={period.bucket}
								keys={["newPatients", "returningPatients"]}
								totals={{ newPatients: t.newPatients, returningPatients: t.patients - t.newPatients }}
							/>
						}
						table={
							<SeriesTable
								series={series}
								bucket={period.bucket}
								keys={["newPatients", "returningPatients"]}
								label={bucketName}
							/>
						}
					/>
					{/* Four equal panels: who the patients are, and where they come from. */}
					<div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
						<Panel title={m("patients.sex")}>
							<Bars
								rows={[
									{ key: "female", label: m("patients.women"), value: patients.sex.female },
									{ key: "male", label: m("patients.men"), value: patients.sex.male },
								]}
								total={seenTotal}
							/>
						</Panel>
						<Panel title={m("patients.age")}>
							<Bars
								rows={patients.age
									.filter((g) => g.key !== "unknown" || g.count > 0)
									.map((g) => ({ key: g.key, label: m.has(`ages.${g.key}`) ? m(`ages.${g.key}`) : g.label, value: g.count }))}
								total={seenTotal}
							/>
						</Panel>
						<Panel title={m("patients.coverage")}>
							<Bars
								rows={patients.coverage.map((c) => ({
									key: c.key,
									label: coverageLabel(c.key, common),
									value: c.count,
								}))}
								total={seenTotal}
							/>
						</Panel>
						{/* Where the patients come from: all seen, and how many were new; "Non renseignée" last. */}
						<Panel title={m("patients.source")}>
							<Bars
								rows={[...patients.source]
									.sort((x, y) => Number(x.key === null) - Number(y.key === null))
									.map((s) => ({
										key: s.key ?? "none",
										label: s.key ? (
											sourceLabel(s.key, common)
										) : (
											<EmptyValue kind="notProvidedFem" />
										),
										value: s.count,
										detail: s.newPatients > 0 ? m("patients.sourceNew", { count: s.newPatients }) : undefined,
									}))}
								total={seenTotal}
							/>
						</Panel>
					</div>
				</>
			),
		},
		{
			key: "affluence",
			label: m("tabs.affluence"),
			content: (
				<div className="grid items-start gap-4 xl:grid-cols-3">
					<Panel title={m("affluence.byDayHour")} description={m("affluence.onPeriod")} className="xl:col-span-2">
						<AffluenceHeatmap cells={affluence.heatmap} />
					</Panel>
					<Panel
						title={m("affluence.leadTime")}
						description={
							median !== null &&
							(median === 0
								? m("affluence.sameDayHint")
								: m("affluence.daysHint", { days: days(median) }))
						}
					>
						<Bars
							rows={affluence.leadTimes.buckets.map((b) => ({ key: b.key, label: m.has(`leadTimes.${b.key}`) ? m(`leadTimes.${b.key}`) : b.label, value: b.count }))}
							total={leadTotal}
						/>
					</Panel>
					<Panel title={m("affluence.origin")} description={m("affluence.originHint")} className="xl:col-span-3">
						<Bars
							rows={[
								{ key: "booked", label: m("affluence.booked"), value: affluence.origins.booked },
								{ key: "walkIn", label: m("affluence.walkIn"), value: affluence.origins.walkIn },
							]}
							total={affluence.origins.booked + affluence.origins.walkIn}
						/>
					</Panel>
				</div>
			),
		},
		...(report.byPractitioner || report.bySpace
			? [
					{
						key: "team",
						label: m(report.byPractitioner && report.bySpace ? "tabs.doctorsSpaces" : report.byPractitioner ? "tabs.doctors" : "tabs.spaces"),
						content: (
							<div className={cn("grid items-start gap-4", (report.bySpace || revenue) && "lg:grid-cols-2")}>
								{report.byPractitioner && (
									<Panel title={m("team.consultationsByDoctor")}>
										<Bars
											rows={report.byPractitioner.map((p) => ({
												key: p.id,
												label: p.name,
												detail: `${m("team.patients", { count: p.patients })} · ${m("team.absences", { rate: formatRate(p.noShowRate) })}`,
												value: p.completed,
											}))}
										/>
									</Panel>
								)}
								{revenue && revenue.byPractitioner.length > 1 && (
									<Panel title={m("team.receivedByDoctor")}>
										<Bars
											rows={revenue.byPractitioner.map((p) => ({ key: p.id, label: p.name, value: p.net }))}
											format={mad}
											total={revenue.totals.net}
										/>
									</Panel>
								)}
								{report.bySpace && (
									<Panel title={m("team.consultationsBySpace")}>
										<Bars
											rows={report.bySpace.map((s) => ({
												key: s.id,
												label: spaceLabel(s),
												detail: `${m("team.newPatients", { count: s.newPatients })} · ${m("team.absences", { rate: formatRate(s.noShowRate) })}`,
												value: s.completed,
											}))}
										/>
									</Panel>
								)}
							</div>
						),
					},
				]
			: []),
		...(result
			? [
					{
						key: "result",
						label: x("tab"),
						content: (
							<>
								<div className="grid gap-3 sm:grid-cols-3">
									<KpiCard
										compact
										tone={result.total.result < 0 ? 4 : 2}
										icon={IconChart}
										title={x("kpi.result")}
										value={mad(result.total.result)}
										valueClassName={result.total.result < 0 ? "text-destructive" : undefined}
										period={result.total.margin === null ? x("noMargin") : x("margin", { margin: format.number(result.total.margin) })}
									/>
									<KpiCard compact tone={1} icon={IconWallet} title={x("kpi.received")} value={mad(result.total.received)} period={periodText} />
									<KpiCard compact tone={4} icon={IconReceipt} title={x("kpi.expenses")} value={mad(result.total.expenses)} period={periodText} />
								</div>
								<ChartPanel
									title={x("chartTitle")}
									description={x("chartHint")}
									chart={<ResultChart months={result.months} />}
									table={<ResultTable months={result.months} total={result.total} />}
								/>
							</>
						),
					},
				]
			: []),
	];

	return (
		<div className="grid min-w-0 grid-cols-1 gap-5">
			<header>
				<h1 className="text-2xl font-semibold tracking-tight">{m("title")}</h1>
				<p className="text-muted-foreground text-sm">
					{format.period(period.from, period.to)} · {m("comparedTo", { days: period.days })}
					{space && ` · ${spaceLabel(space)}`}
				</p>
			</header>

			<ReportsShell filters={<ReportsFilters preset={preset} report={report} userId={user.id} />}>
				<div className={cn("grid gap-3 sm:grid-cols-2", revenue ? "xl:grid-cols-5" : "xl:grid-cols-4")}>
					{revenue && (
						<KpiCard
							compact
							tone={1}
							icon={IconWallet}
							title={m("cards.received")}
							value={mad(revenue.totals.net)}
							change={revenue.change}
							period={periodText}
							hint={m("cards.receivedHint")}
						/>
					)}
					<KpiCard
						compact
						tone={2}
						icon={IconStethoscope}
						title={m("cards.consultations")}
						value={t.completed}
						change={activity.change.completed}
						period={periodText}
						hint={m("cards.consultationsHint")}
					/>
					<KpiCard
						compact
						tone={3}
						icon={IconUsers}
						title={m("cards.seen")}
						value={t.patients}
						change={activity.change.patients}
						period={periodText}
						hint={m("cards.seenHint")}
					/>
					<KpiCard
						compact
						tone={1}
						icon={IconUserAdd}
						title={m("cards.newPatients")}
						value={t.newPatients}
						change={activity.change.newPatients}
						period={periodText}
						hint={m("cards.newPatientsHint")}
					/>
					<KpiCard
						compact
						tone={4}
						icon={IconCalendarRemove}
						title={m("cards.noShowRate")}
						value={formatRate(t.noShowRate)}
						change={points(t.noShowRate, activity.previous.noShowRate)}
						changeUnit="pts"
						invert
						period={periodText}
						hint={m("cards.noShowHint")}
					/>
				</div>

				{empty ? (
					<div className="bg-card flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-16 text-center">
						<IconChart className="text-muted-foreground size-6" />
						<p className="font-medium">{m("empty.title")}</p>
						<p className="text-muted-foreground max-w-sm text-sm">
							{m("empty.hint")}
						</p>
					</div>
				) : (
					<ReportsTabs tabs={tabs} />
				)}
			</ReportsShell>
		</div>
	);
}
