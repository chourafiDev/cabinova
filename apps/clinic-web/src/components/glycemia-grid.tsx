"use client";

import { moroccoDay } from "@cabinova/morocco-time";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { DatePicker } from "@/components/date-picker";
import { IconCheck, IconDrop, IconPlus, IconSpinner, IconTrash } from "@/components/icons";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api-client";
import {
	formatGlycemia,
	GLYCEMIA_HYPO,
	GLYCEMIA_MEALS,
	GLYCEMIA_SLOTS,
	type GlycemiaDay,
	glycemiaKey,
	glycemiaLevel,
	type GlycemiaSlot,
	parseGlycemia,
} from "@/lib/glycemia";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";

type Draft = Record<GlycemiaSlot, string>;

const LEVEL_TONE = {
	low: "border-red-300 bg-red-50 text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300",
	high: "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300",
	ok: "",
} as const;

/**
 * Cycle glycémique, as on the patient's paper sheet: a row per day, before
 * and 2 h after each meal. Typed in at the desk (Salle d'attente) or by the
 * doctor (dossier); a row saves when the cursor leaves it.
 */
export function GlycemiaGrid({ patientId, appointmentId }: { patientId: string; appointmentId: string | null }) {
	const t = useTranslations("patients.glycemia");
	const today = moroccoDay();
	const days = useQuery({
		queryKey: glycemiaKey(patientId),
		queryFn: () => api<GlycemiaDay[]>(`/patients/${patientId}/glycemia`),
	});
	// Days added here and not saved yet (no reading typed in so far).
	const [fresh, setFresh] = useState<string[]>([]);
	const [newDay, setNewDay] = useState(today);
	const firstInputs = useRef(new Map<string, HTMLInputElement>());

	const saved = days.data ?? [];
	const all = [...new Set([...fresh, ...saved.map((d) => d.day)])].sort((a, b) => b.localeCompare(a));
	const byDay = new Map(saved.map((d) => [d.day, d]));

	const addDay = () => {
		if (!newDay || newDay > today) return toast.error(t("dateError"));
		if (!all.includes(newDay)) setFresh((list) => [...list, newDay]);
		requestAnimationFrame(() => firstInputs.current.get(newDay)?.focus());
	};

	const averages = GLYCEMIA_SLOTS.map((slot) => {
		const values = saved.map((d) => d[slot]).filter((v): v is number => v !== null);
		return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
	});

	return (
		<section className={FRAME}>
			<header className={cn(FRAME_HEADER, "flex-wrap gap-2")}>
				<h3 className="flex items-center gap-2 text-sm font-medium">
					<span className="bg-primary/10 text-primary flex size-6 items-center justify-center rounded-md">
						<IconDrop className="size-3.5" />
					</span>
					{t("title")}
					{saved.length > 0 && <span className="text-muted-foreground font-normal tabular-nums">{saved.length}</span>}
				</h3>
				<div className="flex items-center gap-2">
					<DatePicker value={newDay} onChange={setNewDay} max={today} className="h-8 w-44" />
					<Button type="button" size="sm" onClick={addDay}>
						<IconPlus /> {t("addDay")}
					</Button>
				</div>
			</header>
			<div className={cn(SHEET, "overflow-x-auto")}>
				{days.isPending ? (
					<div className="grid gap-2 p-4">
						<Skeleton className="h-8" />
						<Skeleton className="h-8" />
					</div>
				) : days.isError ? (
					<p className="text-destructive p-4 text-sm">{t("loadError")}</p>
				) : all.length === 0 ? (
					<p className="text-muted-foreground px-4 py-8 text-center text-sm">{t("empty")}</p>
				) : (
					// Fixed layout: the six reading columns share the width evenly, headers above their boxes.
					<table className="w-full min-w-[36rem] table-fixed border-collapse text-sm">
						<colgroup>
							<col className="w-36" />
							{GLYCEMIA_SLOTS.map((s) => (
								<col key={s} />
							))}
							<col className="w-11" />
						</colgroup>
						<thead className="bg-muted/40 text-muted-foreground text-xs">
							<tr>
								<th rowSpan={2} className="border-b px-3 text-start align-middle font-medium">
									{t("day")}
								</th>
								{GLYCEMIA_MEALS.map((m) => (
									<th key={m.meal} colSpan={2} className="text-foreground border-s px-2 pt-2.5 pb-1 text-center font-medium">
										{t(`meals.${m.meal}`)}
									</th>
								))}
								<th rowSpan={2} className="border-b" />
							</tr>
							<tr>
								{GLYCEMIA_MEALS.map((m) => (
									<SlotHeads key={m.meal} />
								))}
							</tr>
						</thead>
						<tbody>
							{all.map((day) => (
								<DayRow
									key={`${day}-${byDay.get(day)?.updatedAt ?? "new"}`}
									patientId={patientId}
									appointmentId={appointmentId}
									day={day}
									saved={byDay.get(day) ?? null}
									firstInput={(el) => {
										if (el) firstInputs.current.set(day, el);
										else firstInputs.current.delete(day);
									}}
									onGone={() => setFresh((list) => list.filter((d) => d !== day))}
								/>
							))}
						</tbody>
						{saved.length > 1 && (
							<tfoot>
								<tr className="bg-muted/40 border-t text-xs">
									<td className="text-muted-foreground px-3 py-2 font-medium">{t("average")}</td>
									{averages.map((avg, i) => (
										<td key={GLYCEMIA_SLOTS[i]} className={cn("px-2 py-2 text-center tabular-nums", i % 2 === 0 && "border-s")}>
											<AverageValue slot={GLYCEMIA_SLOTS[i]} value={avg} />
										</td>
									))}
									<td />
								</tr>
							</tfoot>
						)}
					</table>
				)}
				<p className="text-muted-foreground border-t px-4 py-2.5 text-xs">
					{t("legend", { hypo: formatGlycemia(GLYCEMIA_HYPO, "fr") })}
				</p>
			</div>
		</section>
	);
}

function SlotHeads() {
	const t = useTranslations("patients.glycemia");
	return (
		<>
			<th className="border-s border-b px-1 pb-2 text-center font-normal">{t("before")}</th>
			<th className="border-b px-1 pb-2 text-center font-normal">{t("after")}</th>
		</>
	);
}

function AverageValue({ slot, value }: { slot: GlycemiaSlot; value: number | null }) {
	const locale = useLocale();
	if (value === null) return <span className="text-muted-foreground">—</span>;
	const level = glycemiaLevel(slot, Math.round(value * 100) / 100);
	return (
		<span className={cn("font-medium", level === "low" && "text-red-600", level === "high" && "text-amber-600")}>
			{formatGlycemia(value, locale)}
		</span>
	);
}

/** One day of the sheet: six boxes, saved together when the cursor leaves the row. */
function DayRow({
	patientId,
	appointmentId,
	day,
	saved,
	firstInput,
	onGone,
}: {
	patientId: string;
	appointmentId: string | null;
	day: string;
	saved: GlycemiaDay | null;
	firstInput: (el: HTMLInputElement | null) => void;
	onGone: () => void;
}) {
	const t = useTranslations("patients.glycemia");
	const locale = useLocale();
	const fmt = useFormat();
	const queryClient = useQueryClient();
	const initial = Object.fromEntries(
		GLYCEMIA_SLOTS.map((s) => [s, formatGlycemia(saved?.[s] ?? null, locale)]),
	) as Draft;
	const [draft, setDraft] = useState<Draft>(initial);
	const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
	const [removing, setRemoving] = useState(false);

	const parsed = GLYCEMIA_SLOTS.map((s) => parseGlycemia(draft[s]));
	const invalid = new Set(GLYCEMIA_SLOTS.filter((_, i) => parsed[i] === undefined));
	const changed = GLYCEMIA_SLOTS.some((s, i) => (parsed[i] ?? null) !== (saved?.[s] ?? null) && parsed[i] !== undefined);

	const save = async () => {
		if (!changed || invalid.size > 0 || state === "saving") {
			if (invalid.size > 0) toast.error(t("invalid"));
			return;
		}
		const body = Object.fromEntries(GLYCEMIA_SLOTS.map((s, i) => [s, parsed[i] ?? null]));
		const empty = GLYCEMIA_SLOTS.every((_, i) => parsed[i] === null);
		if (empty && !saved) return;
		setState("saving");
		try {
			await api(`/patients/${patientId}/glycemia/${day}`, {
				method: "PUT",
				body: JSON.stringify({ ...body, note: saved?.note ?? null, ...(appointmentId && { appointmentId }) }),
			});
			setState("saved");
			if (empty) onGone();
			await queryClient.invalidateQueries({ queryKey: glycemiaKey(patientId) });
		} catch (err) {
			setState("idle");
			toast.error(err instanceof Error ? err.message : t("saveError"));
		}
	};

	const remove = async () => {
		if (!saved) return onGone();
		setRemoving(true);
		try {
			await api(`/patients/${patientId}/glycemia/${day}`, { method: "DELETE" });
			onGone();
			await queryClient.invalidateQueries({ queryKey: glycemiaKey(patientId) });
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("removeError"));
		} finally {
			setRemoving(false);
		}
	};

	return (
		<tr
			className="border-b last:border-b-0"
			onBlur={(e) => {
				// Saved when the focus leaves the row, not between its boxes.
				if (!e.currentTarget.contains(e.relatedTarget as Node | null)) void save();
			}}
		>
			<td className="px-3 py-1.5 whitespace-nowrap">
				<span className="flex items-center gap-1.5 font-medium tabular-nums">
					{fmt.date(day, { weekday: "short", day: "numeric", month: "short" })}
					{state === "saving" ? (
						<IconSpinner className="text-muted-foreground size-3.5 animate-spin" />
					) : (
						state === "saved" && <IconCheck className="size-3.5 text-green-600" aria-label={t("saved")} />
					)}
				</span>
			</td>
			{GLYCEMIA_SLOTS.map((slot, i) => {
				const level = invalid.has(slot) ? null : glycemiaLevel(slot, parsed[i] ?? null);
				return (
					<td key={slot} className={cn("px-1 py-1.5", i % 2 === 0 && "border-s")}>
						<Input
							ref={i === 0 ? firstInput : undefined}
							value={draft[slot]}
							onChange={(e) => {
								setState("idle");
								setDraft((d) => ({ ...d, [slot]: e.target.value }));
							}}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									void save();
								}
							}}
							inputMode="decimal"
							maxLength={6}
							placeholder="—"
							aria-label={t("readingOf", { slot: t(`slots.${slot}`), day: fmt.date(day) })}
							aria-invalid={invalid.has(slot) || undefined}
							className={cn("h-8 w-full px-1.5 text-center tabular-nums", level && LEVEL_TONE[level])}
						/>
					</td>
				);
			})}
			<td className="px-1 py-1.5 text-end">
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					disabled={removing}
					onClick={remove}
					aria-label={t("removeDay", { day: fmt.date(day) })}
					className="text-muted-foreground"
				>
					{removing ? <IconSpinner className="animate-spin" /> : <IconTrash />}
				</Button>
			</td>
		</tr>
	);
}
