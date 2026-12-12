import { useTranslations } from "next-intl";
import { MAGNITUDE } from "@/lib/reports";

/**
 * A ranked list: label, value and, with `total`, its share in a fixed
 * column, over a thin bar. With a total the bar is that share (28 % fills
 * 28 %), otherwise it is relative to the largest row. No legend: the panel's
 * title says what is measured.
 */
export function Bars({
	rows,
	format = (v) => String(v),
	total,
	empty,
}: {
	rows: { key: string; label: React.ReactNode; value: number; detail?: string }[];
	format?: (value: number) => string;
	total?: number;
	empty?: string;
}) {
	const t = useTranslations("reports.empty");
	const max = Math.max(0, ...rows.map((r) => r.value));
	if (max === 0) return <p className="text-muted-foreground py-6 text-center text-sm">{empty ?? t("noData")}</p>;
	return (
		<ul className="grid min-w-0 grid-cols-1 gap-3.5">
			{rows.map((r) => (
				<li key={r.key} className="grid min-w-0 gap-1.5">
					<div className="flex min-w-0 items-center gap-2 text-sm">
						<span className="min-w-0 truncate">{r.label}</span>
						{r.detail && (
							<span className="bg-primary/8 text-primary shrink-0 rounded-full px-1.5 py-px text-[10px] font-medium whitespace-nowrap">
								{r.detail}
							</span>
						)}
						<span className="ms-auto shrink-0 font-medium whitespace-nowrap tabular-nums">{format(r.value)}</span>
						{total ? (
							<span className="text-muted-foreground w-9 shrink-0 text-end text-xs tabular-nums">
								{Math.round((r.value / total) * 100)} %
							</span>
						) : null}
					</div>
					<div className="bg-muted/70 h-1 overflow-hidden rounded-full">
						<div
							className="h-full rounded-full"
							style={{ width: `${(r.value / (total || max)) * 100}%`, background: MAGNITUDE }}
						/>
					</div>
				</li>
			))}
		</ul>
	);
}
