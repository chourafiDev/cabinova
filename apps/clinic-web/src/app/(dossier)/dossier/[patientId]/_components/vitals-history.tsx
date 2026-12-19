"use client";

import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { IconActivity, IconArrowDown, IconArrowUp, IconChevronRight, IconDrop, IconGauge, IconHeartPulse, IconLab, IconRuler, IconText, IconThermometer, IconWarning, IconWeight, IconWind, type AppIcon } from "@/components/icons";
import { useFlaggedCount, VitalsTiles } from "@/components/vitals-chips";
import { GlycemiaGrid } from "@/components/glycemia-grid";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { moroccoDay } from "@cabinova/morocco-time";
import {
	abnormalFlag,
	bmiCategory,
	bmiOf,
	type Consultation,
	VITAL_FIELDS,
	type VitalField,
	type VitalFlag,
} from "@/lib/consultations";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { ARMS, bmiFor, MEASURES, type Measure, type VitalSigns } from "@/lib/vitals";
import { GlycemiaSummary, useGlycemiaDays } from "./glycemia-summary";
import { Eyebrow } from "./patient-aside";
import { type Point, TrendsCard } from "./trends-card";

/** One dated measurement: taken by the team, or during a consultation. */
export type VitalsEntry = { source: "staff" | "visit"; vitals: VitalSigns };

/** A consultation's constantes in the team's shape (its pressure has no arm: shown as the right one). */
export function consultationVitals(
	c: Pick<Consultation, VitalField | "id">,
	date: string,
	by: string | null,
): VitalsEntry | null {
	if (VITAL_FIELDS.every((f) => c[f] == null)) return null;
	return {
		source: "visit",
		vitals: {
			id: c.id,
			measuredAt: date,
			recordedById: null,
			recordedBy: by,
			bloodGroup: null,
			note: null,
			appointmentId: null,
			weightKg: c.weightKg,
			heightCm: c.heightCm,
			temperatureC: c.temperature,
			glycemia: c.glycemia,
			glycemiaPostprandial: c.glycemiaPostprandial,
			hba1c: c.hba1c,
			bpRightSystolic: c.systolic,
			bpRightDiastolic: c.diastolic,
			bpLeftSystolic: null,
			bpLeftDiastolic: null,
			heartRate: c.heartRate,
			spo2: c.spo2,
			waistCm: null,
			headCircumferenceCm: null,
			abdominalCircumferenceCm: null,
		},
	};
}

/**
 * Left column: the latest value of each constante, wherever it was taken,
 * and the whole history (curves and every measurement) in a sheet below.
 */
export function LatestVitals({
	patientId,
	appointmentId,
	entries,
	points,
	loading,
}: {
	patientId: string;
	/** The visit open in the dossier: a day typed in the Cycle glycémique sheet is linked to it. */
	appointmentId: string | null;
	/** Newest first. */
	entries: VitalsEntry[];
	points: Point[];
	loading: boolean;
}) {
	const t = useTranslations("dossier.latest");
	const fields = useTranslations("patients.vitals.fields");
	const short = useTranslations("patients.vitals.short");
	const bmiLabel = useTranslations("patients.vitals.bmiCategory");
	const format = useFormat();
	const [open, setOpen] = useState(false);
	// Two tabs: the constantes, and the cycle glycémique (its whole sheet in a side panel).
	const [view, setView] = useState<"vitals" | "glycemia">("vitals");
	const [glycemiaOpen, setGlycemiaOpen] = useState(false);
	const glycemiaDays = useGlycemiaDays(patientId);
	const glycemiaLabel = useTranslations("patients.glycemia");

	const latest = entries[0];
	// Each measure from the newest measurement that has it, and the one before (for the change).
	const reading = (pick: (v: VitalSigns) => number | null): Reading | null => {
		const i = entries.findIndex((e) => pick(e.vitals) != null);
		if (i < 0) return null;
		const before = entries.slice(i + 1).find((e) => pick(e.vitals) != null);
		return {
			value: pick(entries[i].vitals) as number,
			previous: before ? pick(before.vitals) : null,
			date: entries[i].vitals.measuredAt,
		};
	};
	/** Under the value: high or low, taken earlier, how it moved, or within range. */
	const status = (r: Reading, flag: Flag | undefined, unit = "", ruled = false): Pick<Result, "status" | "flag" | "trend"> => {
		if (flag) return { status: t(flag), flag };
		if (latest && moroccoDay(new Date(r.date)) !== moroccoDay(new Date(latest.vitals.measuredAt))) {
			return { status: t("takenOn", { date: format.date(r.date, { day: "numeric", month: "short" }) }) };
		}
		const change = r.previous == null ? 0 : Math.round((r.value - r.previous) * 10) / 10;
		if (change !== 0) {
			return {
				status: `${change > 0 ? "+" : "−"}${format.number(Math.abs(change))} ${unit}`.trim(),
				trend: change > 0 ? "up" : "down",
			};
		}
		if (ruled) return { status: t("normal") };
		return { status: r.previous == null ? t("first") : t("stable") };
	};

	const results: Result[] = [];
	for (const arm of ARMS) {
		const sys = reading((v) => v[`bp${arm}Systolic`]);
		const dia = reading((v) => v[`bp${arm}Diastolic`]);
		if (!sys || !dia) continue;
		const flag = flagOf("systolic", sys.value) ?? flagOf("diastolic", dia.value);
		results.push({
			key: arm,
			icon: IconHeartPulse,
			label: short(`bp${arm}`),
			title: t(`bp.${arm}`),
			value: `${sys.value}/${dia.value}`,
			unit: "mmHg",
			...status(sys, flag, "", true),
		});
	}
	for (const { measure, rule, icon } of TILES) {
		const r = reading((v) => v[measure]);
		if (!r) continue;
		const flag = rule ? flagOf(rule, r.value) : undefined;
		const unit = MEASURES[measure].unit;
		results.push({
			key: measure,
			icon,
			label: short(measure),
			title: fields(measure),
			value: format.number(r.value),
			unit,
			...status(r, flag, unit, !!rule),
		});
	}
	const weight = reading((v) => v.weightKg);
	const height = reading((v) => v.heightCm);
	const bmi = weight && height ? bmiOf(weight.value, height.value) : null;
	if (bmi != null) {
		results.push({
			key: "bmi",
			icon: IconGauge,
			label: short("bmi"),
			title: fields("bmi"),
			value: format.number(bmi),
			flag: bmi >= 30 ? "high" : bmi < 18.5 ? "low" : undefined,
			status: bmiLabel(bmiCategory(bmi)),
		});
	}
	const bloodGroup = entries.find((e) => e.vitals.bloodGroup)?.vitals.bloodGroup;
	if (bloodGroup) {
		results.push({ key: "blood", icon: IconDrop, label: short("bloodGroup"),
			title: fields("bloodGroup"), value: bloodGroup, status: fields("bloodGroup") });
	}
	// What needs a look comes first; the rest keep their usual order.
	const ordered = [...results.filter((r) => r.flag), ...results.filter((r) => !r.flag)];


	return (
		<section className={FRAME} aria-label={t("title")}>
			<header className={cn(FRAME_HEADER, "gap-2")}>
				<div role="tablist" aria-label={t("title")} className="bg-muted flex items-center rounded-lg p-0.5">
					{(["vitals", "glycemia"] as const).map((v) => (
						<button
							key={v}
							type="button"
							role="tab"
							aria-selected={view === v}
							onClick={() => setView(v)}
							className={cn(
								"rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors",
								view === v ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
							)}
						>
							{t(`tabs.${v}`)}
						</button>
					))}
				</div>
				{view === "vitals"
					? entries.length > 0 && (
							<button
								type="button"
								onClick={() => setOpen(true)}
								className="text-primary flex items-center gap-0.5 text-xs font-medium hover:underline"
							>
								{t("historyCount", { count: entries.length })} <IconChevronRight className="size-3.5 rtl:-scale-x-100" />
							</button>
						)
					: (
							<button
								type="button"
								onClick={() => setGlycemiaOpen(true)}
								className="text-primary flex items-center gap-0.5 text-xs font-medium hover:underline"
							>
								{glycemiaDays.data?.length
									? t("glycemiaAll", { count: glycemiaDays.data.length })
									: glycemiaLabel("addDay")}{" "}
								<IconChevronRight className="size-3.5 rtl:-scale-x-100" />
							</button>
						)}
			</header>
			{view === "glycemia" ? (
				<div className={cn(SHEET, "p-2")}>
					<GlycemiaSummary patientId={patientId} />
				</div>
			) : (
			<div className={cn(SHEET, "grid gap-2 p-2")}>
			{loading ? (
				<div className="grid grid-cols-3 gap-1.5">
					{[0, 1, 2, 3, 4, 5].map((i) => (
						<Skeleton key={i} className="h-14 rounded-lg" />
					))}
				</div>
			) : !latest ? (
				<p className="text-muted-foreground px-2 py-1 text-xs">{t("empty")}</p>
			) : (
				<>
					<Eyebrow>
						{format.date(latest.vitals.measuredAt, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
						{" · "}
						{latest.vitals.recordedBy ?? t(`source.${latest.source}`)}
					</Eyebrow>
					{/* The note taken with these constantes (salle d'attente or the doctor). */}
					{latest.vitals.note && (
						<div className="bg-muted/50 grid gap-0.5 rounded-lg border px-2.5 py-2">
							<p className="text-muted-foreground flex items-center gap-1 text-[10px] font-medium tracking-wide uppercase">
								<IconText className="size-3" /> {t("note")}
							</p>
							<p className="text-sm whitespace-pre-line">{latest.vitals.note}</p>
						</div>
					)}
					{/* Three to a row, high or low ones first on a light amber: the column fits without scrolling. */}
					<dl className="grid grid-cols-3 gap-1.5">
						{ordered.map((r) => (
							<div
								key={r.key}
								title={`${r.title} · ${r.flag ? t("unusual") : r.status}`}
								className={cn(
									"grid min-w-0 content-start gap-1 rounded-lg border px-2 py-1.5",
									r.flag ? "border-transparent bg-amber-50 dark:bg-amber-950/60" : "bg-card",
								)}
							>
								<dt className="text-muted-foreground truncate text-[10px] font-medium tracking-wide uppercase">{r.label}</dt>
								{/* The unit wraps under a long value (200/100) rather than being cut. */}
								<dd dir="ltr" className="flex min-w-0 flex-wrap items-baseline gap-x-0.5 rtl:justify-end">
									<span
										className={cn(
											"text-base leading-tight font-semibold tabular-nums",
											r.flag && "text-amber-800 dark:text-amber-200",
										)}
									>
										{r.value}
									</span>
									{r.unit && <span className="text-muted-foreground text-[10px]">{r.unit}</span>}
								</dd>
								<dd className="min-w-0">
									{r.flag ? (
										<span className="inline-flex items-center gap-0.5 rounded-full bg-amber-200/70 px-1.5 py-px text-[10px] font-medium text-amber-900 dark:bg-amber-900 dark:text-amber-100">
											{r.flag === "high" ? <IconArrowUp className="size-2.5" /> : <IconArrowDown className="size-2.5" />}
											{r.status}
										</span>
									) : (
										<span className="text-muted-foreground flex min-w-0 items-center gap-0.5 text-[10px]">
											{r.trend === "up" && <IconArrowUp className="size-2.5 shrink-0" />}
											{r.trend === "down" && <IconArrowDown className="size-2.5 shrink-0" />}
											<span className="truncate" dir={r.trend ? "ltr" : undefined}>
												{r.status}
											</span>
										</span>
									)}
								</dd>
							</div>
						))}
					</dl>
				</>
			)}
			</div>
			)}

			{/* Every day of the cycle glycémique, editable (typed from the patient's sheet). */}
			<Sheet open={glycemiaOpen} onOpenChange={setGlycemiaOpen}>
				<SheetContent className="w-full gap-0 overflow-y-auto data-[side=right]:sm:max-w-4xl">
					<SheetHeader className="border-b p-3">
						<SheetTitle>{glycemiaLabel("title")}</SheetTitle>
						<SheetDescription>{t("glycemiaSheetDescription")}</SheetDescription>
					</SheetHeader>
					<div className="p-3">
						<GlycemiaGrid patientId={patientId} appointmentId={appointmentId} />
					</div>
				</SheetContent>
			</Sheet>

			<Sheet open={open} onOpenChange={setOpen}>
				<SheetContent side="bottom" className="max-h-[85svh] overflow-y-auto">
					<div className="mx-auto grid w-full max-w-6xl gap-4 p-4">
						<SheetHeader className="p-0">
							<SheetTitle>{t("sheetTitle")}</SheetTitle>
							<SheetDescription>{t("sheetDescription", { count: entries.length })}</SheetDescription>
						</SheetHeader>
						<div className="grid items-start gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
							<TrendsCard points={points} />
							<ol className="grid gap-3">
								{entries.map(({ source, vitals: v }) => (
									<HistoryEntry
										key={`${source}-${v.id}`}
										source={source}
										vitals={v}
										bmi={bmiFor(
											v,
											entries.map((e) => e.vitals),
										)}
									/>
								))}
							</ol>
						</div>
					</div>
				</SheetContent>
			</Sheet>
		</section>
	);
}

/** A measure's latest value, and the one before it when there is one. */
type Reading = { value: number; previous: number | null; date: string };

/** One result panel: the measure, its value, a word on it. */
type Result = {
	key: string;
	icon: AppIcon;
	label: string;
	title: string;
	value: string;
	unit?: string;
	/** Out of range, and which way. */
	flag?: Flag;
	/** How it moved since the measurement before. */
	trend?: "up" | "down";
	status: string;
};

type Flag = VitalFlag;

const flagOf = (rule: VitalField, value: number) => abnormalFlag(rule, value);

/** The panels after the blood pressure, most looked-at first; the abnormal rule each follows. */
const TILES: { measure: Measure; icon: AppIcon; rule?: VitalField }[] = [
	{ measure: "heartRate", icon: IconActivity, rule: "heartRate" },
	{ measure: "spo2", icon: IconWind, rule: "spo2" },
	{ measure: "temperatureC", icon: IconThermometer, rule: "temperature" },
	{ measure: "weightKg", icon: IconWeight },
	{ measure: "heightCm", icon: IconRuler },
	{ measure: "glycemia", icon: IconDrop, rule: "glycemia" },
	{ measure: "glycemiaPostprandial", icon: IconDrop, rule: "glycemiaPostprandial" },
	{ measure: "hba1c", icon: IconLab, rule: "hba1c" },
	{ measure: "waistCm", icon: IconRuler },
	{ measure: "abdominalCircumferenceCm", icon: IconRuler },
	{ measure: "headCircumferenceCm", icon: IconRuler },
];

/** One dated measurement in the history: when, by whom, then its values as tiles. */
function HistoryEntry({ source, vitals: v, bmi }: { source: VitalsEntry["source"]; vitals: VitalSigns; bmi: number | null }) {
	const t = useTranslations("dossier.latest");
	const format = useFormat();
	const flagged = useFlaggedCount(v, bmi);
	return (
		<li className={FRAME}>
			<header className={FRAME_HEADER}>
				<div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs">
					<span className="text-sm font-medium tabular-nums">
						{format.date(v.measuredAt, { day: "numeric", month: "short", year: "numeric" })}
						<span className="text-muted-foreground font-normal">
							{" · "}
							{format.date(v.measuredAt, { hour: "2-digit", minute: "2-digit" })}
						</span>
					</span>
					<span className="bg-card text-muted-foreground rounded-full border px-2 py-px">{t(`source.${source}`)}</span>
					{v.recordedBy && <span className="text-muted-foreground truncate">{v.recordedBy}</span>}
				</div>
				{flagged > 0 && (
					<span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-px text-[11px] font-medium text-amber-900 dark:bg-amber-900 dark:text-amber-100">
						<IconWarning className="size-3" />
						{t("toWatch", { count: flagged })}
					</span>
				)}
			</header>
			<div className={cn(SHEET, "grid gap-2 p-2")}>
				<VitalsTiles vitals={v} bmi={bmi} />
				{v.note && (
					<p className="text-muted-foreground border-t px-1 pt-2 text-xs whitespace-pre-line">{v.note}</p>
				)}
			</div>
		</li>
	);
}
