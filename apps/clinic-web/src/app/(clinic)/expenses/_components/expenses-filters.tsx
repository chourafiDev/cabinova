"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { IconSearch } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ExpenseType } from "@/lib/expenses";
import { spaceLabel } from "@/lib/spaces";
import { RangePicker } from "../../payments/_components/history-filters";

const ALL = "all";

type Filters = {
	q: string | null;
	type: string | null;
	space: string | null;
	range: { from: string; to: string } | null;
};

/** Search, type, space and Payée entre, kept in the URL. */
export function ExpensesFilters({
	filters,
	types,
	spaces,
}: {
	filters: Filters;
	types: ExpenseType[];
	/** Only with several spaces. */
	spaces: { id: string; name: string; city: string | null }[];
}) {
	const router = useRouter();
	const t = useTranslations("expenses.filters");
	const [q, setQ] = useState(filters.q ?? "");
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

	const go = (changes: Record<string, string | null>) => {
		const params = new URLSearchParams();
		const current: Record<string, string | null> = {
			q: filters.q,
			type: filters.type,
			espace: filters.space,
			du: filters.range?.from ?? null,
			au: filters.range?.to ?? null,
			...changes,
		};
		for (const [k, v] of Object.entries(current)) if (v) params.set(k, v);
		router.push(params.size ? `/expenses?${params}` : "/expenses", { scroll: false });
	};

	// Typing searches after a short pause.
	const search = (value: string) => {
		setQ(value);
		clearTimeout(timer.current);
		timer.current = setTimeout(() => go({ q: value.trim() || null }), 350);
	};

	return (
		<div className="flex flex-wrap items-center gap-2">
			<div className="relative w-full sm:w-64">
				<IconSearch className="text-muted-foreground absolute start-2.5 top-1/2 size-4 -translate-y-1/2" />
				<Input value={q} onChange={(e) => search(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="h-8 ps-8" />
			</div>
			<Select value={filters.type ?? ALL} onValueChange={(v) => go({ type: v === ALL ? null : v })}>
				<SelectTrigger size="sm" className="w-auto min-w-36" aria-label={t("type")}>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value={ALL}>{t("allTypes")}</SelectItem>
					{types.map((type) => (
						<SelectItem key={type.id} value={type.id}>
							{type.name}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			{spaces.length > 1 && (
				<Select value={filters.space ?? ALL} onValueChange={(v) => go({ espace: v === ALL ? null : v })}>
					<SelectTrigger size="sm" className="w-auto min-w-40" aria-label={t("space")}>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={ALL}>{t("allSpaces")}</SelectItem>
						{spaces.map((s) => (
							<SelectItem key={s.id} value={s.id}>
								{spaceLabel(s)}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			)}
			<RangePicker range={filters.range} onChange={(r) => go({ du: r?.from ?? null, au: r?.to ?? null })} />
		</div>
	);
}
