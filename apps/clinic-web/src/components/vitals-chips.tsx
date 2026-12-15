"use client";

import { useTranslations } from "next-intl";
import { IconArrowDown, IconArrowUp } from "@/components/icons";
import { abnormalFlag, type VitalField, type VitalFlag } from "@/lib/consultations";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { ARMS, MEASURES, type Measure, type VitalSigns } from "@/lib/vitals";

const SHOWN: Measure[] = [
	"weightKg",
	"heightCm",
	"temperatureC",
	"glycemia",
	"glycemiaPostprandial",
	"hba1c",
	"heartRate",
	"spo2",
	"waistCm",
	"headCircumferenceCm",
	"abdominalCircumferenceCm",
];
const ABNORMAL: Partial<Record<Measure, VitalField>> = {
	temperatureC: "temperature",
	glycemia: "glycemia",
	glycemiaPostprandial: "glycemiaPostprandial",
	hba1c: "hba1c",
	heartRate: "heartRate",
	spo2: "spo2",
};

type Reading = { key: string; label: string; value: string; unit?: string; flag?: VitalFlag };

/** One measurement's values, in the usual order, each with its label and whether it is out of range. */
function useReadings(v: VitalSigns, bmi: number | null): Reading[] {
	const t = useTranslations("patients.vitals");
	const format = useFormat();
	return [
		...ARMS.map((arm) => {
			const sys = v[`bp${arm}Systolic`];
			const dia = v[`bp${arm}Diastolic`];
			return (
				sys != null &&
				dia != null && {
					key: arm,
					label: t(`short.bp${arm}`),
					value: `${sys}/${dia}`,
					unit: "mmHg",
					flag: abnormalFlag("systolic", sys) ?? abnormalFlag("diastolic", dia),
				}
			);
		}),
		...SHOWN.map((m) => {
			const value = v[m];
			const rule = ABNORMAL[m];
			return (
				value != null && {
					key: m,
					label: t(`short.${m}`),
					value: format.number(value),
					unit: MEASURES[m].unit,
					flag: rule ? abnormalFlag(rule, value) : undefined,
				}
			);
		}),
		bmi != null && {
			key: "bmi",
			label: t("short.bmi"),
			value: format.number(bmi),
			flag: bmi >= 30 ? ("high" as const) : bmi < 18.5 ? ("low" as const) : undefined,
		},
		v.bloodGroup && { key: "blood", label: t("short.bloodGroup"), value: v.bloodGroup },
	].filter(Boolean) as Reading[];
}

/** How many values of a measurement are out of range. */
export function useFlaggedCount(v: VitalSigns, bmi: number | null) {
	return useReadings(v, bmi).filter((r) => r.flag).length;
}

/** One measurement as small labelled values; unusual ones in amber. */
export function VitalsChips({ vitals: v, bmi }: { vitals: VitalSigns; bmi: number | null }) {
	const chips = useReadings(v, bmi);
	return (
		<div className="flex flex-wrap gap-1">
			{chips.map((c) => (
				<span
					key={c.key}
					dir="auto"
					className={cn("rounded-md px-1.5 py-0.5 text-xs tabular-nums", c.flag ? "bg-amber-50 text-amber-800" : "bg-muted")}
				>
					{c.label} {c.value}
					{/* Blood pressure reads without its unit, as before. */}
					{c.unit && c.unit !== "mmHg" ? ` ${c.unit}` : ""}
				</span>
			))}
		</div>
	);
}

/**
 * One measurement as small tiles, as on the dossier's latest constantes: the
 * label above, the value and its unit, out-of-range ones on amber with ↑ or ↓.
 */
export function VitalsTiles({ vitals: v, bmi }: { vitals: VitalSigns; bmi: number | null }) {
	const tiles = useReadings(v, bmi);
	return (
		<dl className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-1.5">
			{tiles.map((r) => (
				<div
					key={r.key}
					className={cn(
						"grid min-w-0 content-start gap-0.5 rounded-lg border px-2.5 py-1.5",
						r.flag ? "border-transparent bg-amber-50 dark:bg-amber-950/60" : "bg-card",
					)}
				>
					<dt
						className={cn(
							"flex min-w-0 items-center gap-1 text-[10px] font-medium tracking-wide uppercase",
							r.flag ? "text-amber-800 dark:text-amber-200" : "text-muted-foreground",
						)}
					>
						<span className="truncate">{r.label}</span>
						{r.flag === "high" && <IconArrowUp className="size-3 shrink-0" />}
						{r.flag === "low" && <IconArrowDown className="size-3 shrink-0" />}
					</dt>
					<dd dir="ltr" className="flex min-w-0 flex-wrap items-baseline gap-x-0.5 rtl:justify-end">
						<span
							className={cn(
								"text-sm leading-tight font-semibold tabular-nums",
								r.flag && "text-amber-800 dark:text-amber-200",
							)}
						>
							{r.value}
						</span>
						{r.unit && <span className="text-muted-foreground text-[10px]">{r.unit}</span>}
					</dd>
				</div>
			))}
		</dl>
	);
}
