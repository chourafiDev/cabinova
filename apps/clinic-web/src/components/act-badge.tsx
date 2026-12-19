"use client";

import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api-client";
import { type Act, type ActColor, actChip } from "@/lib/payments";
import { cn } from "@/lib/utils";

/** The price list, shared with every act shown (cached: one request for the page). */
function useActs() {
	return useQuery({ queryKey: ["acts"], queryFn: () => api<Act[]>("/acts"), staleTime: 60_000 }).data;
}

/**
 * An act, everywhere in the app: a badge in its agenda colour, its
 * abbreviation then its name. Colour and abbreviation are looked up in the
 * price list (by id, else by name) when not given; a free line stays grey.
 */
export function ActBadge({
	name,
	actId,
	short,
	color,
	className,
}: {
	name: string;
	actId?: string | null;
	short?: string | null;
	color?: ActColor | null;
	className?: string;
}) {
	const acts = useActs();
	const known =
		color === undefined || short === undefined
			? acts?.find((a) => (actId ? a.id === actId : a.name.toLowerCase() === name.toLowerCase()))
			: undefined;
	const tone = color ?? known?.color ?? "gray";
	const abbreviation = short === undefined ? known?.abbreviation : short;
	return (
		<span
			className={cn(
				"inline-flex max-w-44 min-w-0 shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium",
				className,
			)}
			style={actChip(tone)}
			title={name}
		>
			{abbreviation && (
				<span dir="ltr" className="shrink-0 font-mono text-[10px] font-semibold opacity-75">
					{abbreviation}
				</span>
			)}
			<span className="truncate">{name}</span>
		</span>
	);
}

/** Several acts (a bill), side by side; past `max`, a « +N » with all of them on hover. */
export function ActBadges({
	acts,
	max = 2,
	className,
}: {
	acts: { name: string; actId?: string | null; short?: string | null; color?: ActColor | null }[];
	max?: number;
	className?: string;
}) {
	const hidden = acts.length - max;
	return (
		<span className={cn("flex flex-wrap items-center gap-1", className)} title={acts.map((a) => a.name).join(" · ")}>
			{acts.slice(0, hidden === 1 ? acts.length : max).map((act, i) => (
				<ActBadge key={i} {...act} />
			))}
			{hidden > 1 && (
				<span className="bg-muted text-muted-foreground rounded-md px-1.5 py-0.5 text-xs font-medium tabular-nums">
					+{hidden}
				</span>
			)}
		</span>
	);
}
