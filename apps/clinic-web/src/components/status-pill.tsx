import { cn } from "@/lib/utils";

export type PillTone = "success" | "warning" | "danger" | "info" | "neutral";

const TONES: Record<PillTone, string> = {
	success: "bg-emerald-50 text-emerald-800 ring-emerald-200",
	warning: "bg-amber-50 text-amber-800 ring-amber-200",
	danger: "bg-red-50 text-red-700 ring-red-200",
	info: "bg-sky-50 text-sky-800 ring-sky-200",
	neutral: "bg-muted text-muted-foreground ring-border",
};
const DOTS: Record<PillTone, string> = {
	success: "bg-success",
	warning: "bg-warning",
	danger: "bg-destructive",
	info: "bg-info",
	neutral: "bg-muted-foreground/50",
};

/**
 * How something stands, in every table: a soft pill with a fine edge and a
 * dot of its colour. `dot={false}` for a plain fact (a coverage), not a state.
 */
export function StatusPill({
	tone,
	dot = true,
	className,
	children,
	...props
}: Omit<React.ComponentProps<"span">, "color"> & { tone: PillTone; dot?: boolean }) {
	return (
		<span
			className={cn(
				"inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums ring-1 ring-inset",
				TONES[tone],
				className,
			)}
			{...props}
		>
			{dot && <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", DOTS[tone])} />}
			{children}
		</span>
	);
}
