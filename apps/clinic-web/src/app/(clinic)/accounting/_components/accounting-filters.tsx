"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { IconChevronDown, IconSearch } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { moroccoDay } from "@cabinova/morocco-time";
import { useCoverages } from "@/hooks/use-coverages";
import { coverageLabel } from "@/lib/patients";
import { ACCOUNTING_BALANCES, ACCOUNTING_SENT, pickedCoverages } from "@/lib/accounting";
import { HISTORY_PRESETS, type HistoryPreset } from "@/lib/payments";
import { spaceLabel } from "@/lib/spaces";
import { cn } from "@/lib/utils";
import { RangePicker } from "../../payments/_components/history-filters";

const ALL = "all";
/** How many years back the year picker goes (this one included). */
const YEARS = 5;

/**
 * Above the table: the period (presets, a year or Du … au …), then the patient, the
 * mutuelle, the balance and the space. Everything lives in the URL.
 */
export function AccountingFilters({
	preset,
	range,
	spaces,
}: {
	preset: HistoryPreset;
	range: { from: string; to: string } | null;
	spaces: { id: string; name: string; city: string | null }[];
}) {
	const router = useRouter();
	const pathname = usePathname();
	const params = useSearchParams();
	const t = useTranslations("accounting");
	const payments = useTranslations("payments");

	const go = (changes: Record<string, string | null>) => {
		const next = new URLSearchParams(params.toString());
		next.delete("patient");
		next.delete("page");
		for (const [k, v] of Object.entries(changes)) {
			if (v === null) next.delete(k);
			else next.set(k, v);
		}
		const qs = next.toString();
		router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
	};

	// The search follows the typing, a moment after the last key.
	const current = params.get("q") ?? "";
	const [search, setSearch] = useState(current);
	useEffect(() => {
		if (search.trim() === current) return;
		const timer = setTimeout(() => go({ q: search.trim() || null }), 350);
		return () => clearTimeout(timer);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [search]);

	// The year picker: this year and the ones before; set when the period is exactly one whole year.
	const thisYear = Number(moroccoDay().slice(0, 4));
	const years = Array.from({ length: YEARS }, (_, i) => thisYear - i);
	const year = years.find((y) => range?.from === `${y}-01-01` && range.to === `${y}-12-31`);
	const balance = params.get("solde") ?? ALL;
	const sent = params.get("mut") ?? ALL;

	return (
		<div className="grid gap-2">
			<div className="flex flex-wrap items-center gap-2">
				<div className="bg-muted flex rounded-lg p-0.5 text-sm" role="group" aria-label={payments("presets.label")}>
					{HISTORY_PRESETS.map((p) => (
						<button
							key={p.key}
							type="button"
							aria-pressed={!range && preset === p.key}
							onClick={() => go({ periode: p.key, du: null, au: null })}
							className={cn(
								"rounded-md px-3 py-1 whitespace-nowrap transition-colors",
								!range && preset === p.key
									? "bg-background font-medium shadow-sm"
									: "text-muted-foreground hover:text-foreground",
							)}
						>
							{payments(`presets.${p.key}`)}
						</button>
					))}
				</div>
				<RangePicker
					range={range}
					onChange={(r) => (r ? go({ du: r.from, au: r.to, periode: null }) : go({ du: null, au: null }))}
				/>
				<Select
					value={year ? String(year) : ""}
					onValueChange={(y) => go({ du: `${y}-01-01`, au: `${y}-12-31`, periode: null })}
				>
					<SelectTrigger size="sm" className={cn("w-auto min-w-28", year && "border-primary")} aria-label={t("year")}>
						<SelectValue placeholder={t("year")} />
					</SelectTrigger>
					<SelectContent>
						{years.map((y) => (
							<SelectItem key={y} value={String(y)}>
								{y}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				{spaces.length > 1 && (
					<Select value={params.get("espace") ?? ALL} onValueChange={(v) => go({ espace: v === ALL ? null : v })}>
						<SelectTrigger size="sm" className="w-auto min-w-40" aria-label={payments("filters.space")}>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ALL}>{payments("filters.allSpaces")}</SelectItem>
							{spaces.map((s) => (
								<SelectItem key={s.id} value={s.id}>
									{spaceLabel(s)}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				)}
			</div>

			<div className="flex flex-wrap items-center gap-2">
				<div className="relative min-w-56 flex-1 sm:max-w-sm">
					<IconSearch className="text-muted-foreground pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2" />
					<Input
						type="search"
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						placeholder={t("search")}
						aria-label={t("search")}
						className="h-8 ps-8"
					/>
				</div>
				<CoverageFilter
					value={pickedCoverages(params.get("mutuelle"))}
					onChange={(list) => go({ mutuelle: list.length ? list.join(",") : null })}
				/>
				<div className="flex items-center gap-2">
					<span className="text-muted-foreground text-sm">{t("sent.label")}</span>
					<div className="bg-muted flex rounded-lg p-0.5 text-sm" role="group" aria-label={t("sent.label")}>
						{[ALL, ...ACCOUNTING_SENT].map((s) => (
							<button
								key={s}
								type="button"
								aria-pressed={sent === s}
								onClick={() => go({ mut: s === ALL ? null : s })}
								className={cn(
									"rounded-md px-3 py-1 whitespace-nowrap transition-colors",
									sent === s ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground",
								)}
							>
								{t(`sent.${s}`)}
							</button>
						))}
					</div>
				</div>
				<div className="bg-muted flex rounded-lg p-0.5 text-sm" role="group" aria-label={t("balance.label")}>
					{[ALL, ...ACCOUNTING_BALANCES].map((b) => (
						<button
							key={b}
							type="button"
							aria-pressed={balance === b}
							onClick={() => go({ solde: b === ALL ? null : b })}
							className={cn(
								"rounded-md px-3 py-1 whitespace-nowrap transition-colors",
								balance === b ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground",
							)}
						>
							{t(`balance.${b}`)}
						</button>
					))}
				</div>
			</div>
		</div>
	);
}

/** Mutuelles to show, several at once (none ticked: every one). */
function CoverageFilter({ value, onChange }: { value: string[]; onChange: (list: string[]) => void }) {
	const t = useTranslations("accounting");
	const common = useTranslations("common");
	const { data } = useCoverages();
	// The cabinet's list, "none", then one picked that was since removed.
	const listed = [...data.map((c) => c.name), "none"];
	const options = [...listed, ...value.filter((v) => !listed.includes(v))];
	const label =
		value.length === 0
			? t("allCoverages")
			: value.length === 1
				? coverageLabel(value[0], common)
				: t("someCoverages", { count: value.length });
	// Kept in the list's order, whatever the order of the clicks.
	const toggle = (c: string, on: boolean) => onChange(options.filter((x) => (x === c ? on : value.includes(x))));

	return (
		<Popover>
			<PopoverTrigger asChild>
				<Button
					variant="outline"
					size="sm"
					className={cn("min-w-44 justify-between gap-2 font-normal", value.length > 0 && "border-primary")}
					aria-label={t("coverage")}
				>
					<span className="truncate">{label}</span>
					<IconChevronDown className="text-muted-foreground" />
				</Button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-60 p-1">
				<ul role="group" aria-label={t("coverage")}>
					{options.map((c) => (
						<li key={c}>
							<label className="hover:bg-muted flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm">
								<Checkbox checked={value.includes(c)} onCheckedChange={(on) => toggle(c, on === true)} />
								<span className="min-w-0 flex-1 truncate">{coverageLabel(c, common)}</span>
							</label>
						</li>
					))}
				</ul>
				{value.length > 0 && (
					<div className="mt-1 border-t pt-1">
						<Button variant="ghost" size="sm" className="text-muted-foreground w-full" onClick={() => onChange([])}>
							{t("allCoverages")}
						</Button>
					</div>
				)}
			</PopoverContent>
		</Popover>
	);
}
