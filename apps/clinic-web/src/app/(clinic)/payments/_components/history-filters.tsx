"use client";

import { format as formatDay } from "date-fns";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import type { DateRange } from "react-day-picker";
import { arMA, fr } from "react-day-picker/locale";
import { IconCalendar, IconClose } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { HISTORY_PRESETS, type HistoryPreset, METHODS } from "@/lib/payments";
import { spaceLabel } from "@/lib/spaces";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";

/** "YYYY-MM-DD" → a Date at noon (no time zone shifts the day). */
const toDate = (day: string) => new Date(`${day}T12:00:00`);

const ALL = "all";

/** One row above the history or the closes: period, then space and method. */
export function HistoryFilters({
	view,
	preset,
	range,
	space,
	method,
	spaces,
}: {
	view: "historique" | "clotures";
	preset: HistoryPreset;
	/** Du … au …, when chosen on the calendar (then no preset is on). */
	range: { from: string; to: string } | null;
	space: string | null;
	method: string | null;
	spaces: { id: string; name: string; city: string | null }[];
}) {
	const router = useRouter();
	const t = useTranslations("payments");
	const go = (changes: Record<string, string | null>) => {
		const params = new URLSearchParams({ vue: view });
		if (range) {
			params.set("du", range.from);
			params.set("au", range.to);
		} else params.set("periode", preset);
		if (space) params.set("espace", space);
		if (method) params.set("mode", method);
		for (const [k, v] of Object.entries(changes)) {
			if (v === null) params.delete(k);
			else params.set(k, v);
		}
		router.push(`/payments?${params}`, { scroll: false });
	};

	return (
		<div className="flex flex-wrap items-center gap-2">
			<div className="bg-muted flex rounded-lg p-0.5 text-sm" role="group" aria-label={t("presets.label")}>
				{HISTORY_PRESETS.map((p) => (
					<button
						key={p.key}
						type="button"
						aria-pressed={!range && preset === p.key}
						onClick={() => go({ periode: p.key, du: null, au: null, page: null })}
						className={cn(
							"rounded-md px-3 py-1 whitespace-nowrap transition-colors",
							!range && preset === p.key ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground",
						)}
					>
						{t(`presets.${p.key}`)}
					</button>
				))}
			</div>
			<RangePicker
				range={range}
				onChange={(r) =>
					r ? go({ du: r.from, au: r.to, periode: null, page: null }) : go({ du: null, au: null, page: null })
				}
			/>
			{spaces.length > 1 && (
				<Select value={space ?? ALL} onValueChange={(v) => go({ espace: v === ALL ? null : v, page: null })}>
					<SelectTrigger size="sm" className="w-auto min-w-40" aria-label={t("filters.space")}>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={ALL}>{t("filters.allSpaces")}</SelectItem>
						{spaces.map((s) => (
							<SelectItem key={s.id} value={s.id}>
								{spaceLabel(s)}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			)}
			{view === "historique" && (
				<Select value={method ?? ALL} onValueChange={(v) => go({ mode: v === ALL ? null : v, page: null })}>
					<SelectTrigger size="sm" className="w-auto min-w-36" aria-label={t("methods.label")}>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={ALL}>{t("methods.all")}</SelectItem>
						{METHODS.map((m) => (
							<SelectItem key={m.value} value={m.value}>
								{t(`methods.${m.value}`)}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			)}
		</div>
	);
}

/** Du … au …: two months side by side; the second click closes it. */
export function RangePicker({
	range,
	onChange,
}: {
	range: { from: string; to: string } | null;
	onChange: (range: { from: string; to: string } | null) => void;
}) {
	const t = useTranslations("payments.filters");
	const format = useFormat();
	const ar = useLocale() === "ar";
	const [open, setOpen] = useState(false);
	const [draft, setDraft] = useState<DateRange | undefined>();
	const selected = draft ?? (range ? { from: toDate(range.from), to: toDate(range.to) } : undefined);
	const today = new Date();

	return (
		<div className="flex items-center">
			<Popover
				open={open}
				onOpenChange={(o) => {
					setOpen(o);
					setDraft(undefined);
				}}
			>
				<PopoverTrigger asChild>
					<Button
						variant="outline"
						size="sm"
						className={cn("h-8 font-normal", range ? "border-primary text-foreground" : "text-muted-foreground", range && "rounded-e-none")}
					>
						<IconCalendar className="text-muted-foreground" />
						{range ? format.period(range.from, range.to) : t("range")}
					</Button>
				</PopoverTrigger>
				<PopoverContent align="start" className="w-auto p-0">
					<Calendar
						mode="range"
						locale={ar ? arMA : fr}
						dir={ar ? "rtl" : "ltr"}
						numberOfMonths={2}
						selected={selected}
						defaultMonth={selected?.from ?? new Date(today.getFullYear(), today.getMonth() - 1)}
						disabled={{ after: today }}
						onSelect={(_, day) => {
							// First click: the start; second: the end (in either order), then apply.
							if (!draft?.from || draft.to) {
								setDraft({ from: day, to: undefined });
								return;
							}
							const [a, b] = draft.from <= day ? [draft.from, day] : [day, draft.from];
							setOpen(false);
							setDraft(undefined);
							onChange({ from: formatDay(a, "yyyy-MM-dd"), to: formatDay(b, "yyyy-MM-dd") });
						}}
					/>
					<p className="text-muted-foreground border-t px-3 py-2 text-xs">
						{draft?.from ? t("rangeEnd") : t("rangeStart")}
					</p>
				</PopoverContent>
			</Popover>
			{range && (
				<Button
					variant="outline"
					size="icon"
					className="border-primary size-8 rounded-s-none border-s-0"
					aria-label={t("clearRange")}
					onClick={() => onChange(null)}
				>
					<IconClose />
				</Button>
			)}
		</div>
	);
}
