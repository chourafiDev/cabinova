"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api-client";
import { formatGlycemia, GLYCEMIA_MEALS, type GlycemiaDay, glycemiaKey, glycemiaLevel, type GlycemiaSlot } from "@/lib/glycemia";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./patient-aside";

/** The days shown in the column; the rest in the full sheet. */
const SHOWN = 3;

const TONE = {
	low: "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300",
	high: "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200",
	ok: "bg-card",
} as const;

/** The patient's cycle glycémique days (newest first), for the dossier's column and its sheet. */
export function useGlycemiaDays(patientId: string) {
	return useQuery({
		queryKey: glycemiaKey(patientId),
		queryFn: () => api<GlycemiaDay[]>(`/patients/${patientId}/glycemia`),
		select: (days) => [...days].sort((a, b) => b.day.localeCompare(a.day)),
	});
}

/**
 * Dossier › left column › Cycle glycémique: the latest days as on the paper
 * sheet, narrow — a column per meal, « avant » above « 2 h après », out of
 * target in amber, a hypo in red. Every day, editable, in the sheet.
 */
export function GlycemiaSummary({ patientId }: { patientId: string }) {
	const t = useTranslations("patients.glycemia");
	const latest = useTranslations("dossier.latest");
	const locale = useLocale();
	const format = useFormat();
	const days = useGlycemiaDays(patientId);

	if (days.isPending) {
		return (
			<div className="grid gap-1.5">
				<Skeleton className="h-20 rounded-lg" />
				<Skeleton className="h-20 rounded-lg" />
			</div>
		);
	}
	if (days.isError) return <p className="text-destructive px-2 py-1 text-xs">{t("loadError")}</p>;
	if (days.data.length === 0) return <p className="text-muted-foreground px-2 py-1 text-xs">{latest("glycemiaEmpty")}</p>;

	const cell = (slot: GlycemiaSlot, value: number | null) => {
		const level = glycemiaLevel(slot, value);
		return (
			<td
				key={slot}
				title={t(`slots.${slot}`)}
				className={cn("h-7 rounded-md border text-center text-xs font-semibold tabular-nums", level ? TONE[level] : "text-muted-foreground font-normal")}
			>
				{value === null ? "–" : formatGlycemia(value, locale)}
			</td>
		);
	};

	return (
		<div className="grid gap-2">
			{days.data.slice(0, SHOWN).map((d) => (
				<div key={d.id} className="grid gap-1">
					<Eyebrow>{format.date(d.day, { weekday: "short", day: "numeric", month: "long" })}</Eyebrow>
					<table className="w-full table-fixed border-separate border-spacing-1 text-xs">
						<thead>
							<tr className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
								<th className="w-14" />
								{GLYCEMIA_MEALS.map((m) => (
									<th key={m.meal} className="truncate font-medium">
										{t(`meals.${m.meal}`)}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							<tr>
								<th className="text-muted-foreground text-start text-[10px] font-medium">{t("before")}</th>
								{GLYCEMIA_MEALS.map((m) => cell(m.before, d[m.before]))}
							</tr>
							<tr>
								<th className="text-muted-foreground text-start text-[10px] font-medium">{t("after")}</th>
								{GLYCEMIA_MEALS.map((m) => cell(m.after, d[m.after]))}
							</tr>
						</tbody>
					</table>
				</div>
			))}
		</div>
	);
}
