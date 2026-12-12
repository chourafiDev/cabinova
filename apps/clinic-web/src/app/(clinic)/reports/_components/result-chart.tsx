"use client";

import { useLocale, useTranslations } from "next-intl";
import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { directionOf, intlLocale } from "@/i18n/config";
import type { ResultMonth } from "@/lib/expenses";
import { MAGNITUDE } from "@/lib/reports";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";

/** Compact MAD for the axis: 125000 (centimes) → "1,3 k"; negative results too. */
const axis = (centimes: number, locale: string) => {
	const value = centimes / 100;
	return Math.abs(value) >= 1000 ? `${(value / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} k` : String(Math.round(value));
};

const monthTitle = (month: string, format: ReturnType<typeof useFormat>, short = false) => {
	const label = format.date(`${month}-01`, { day: undefined, month: short ? "short" : "long" });
	return label.charAt(0).toUpperCase() + label.slice(1);
};

/** Received and charges side by side each month, the result as a line. */
export function ResultChart({ months }: { months: ResultMonth[] }) {
	const t = useTranslations("expenses.result");
	const format = useFormat();
	const locale = useLocale();
	const rtl = directionOf(locale) === "rtl";
	const config = {
		received: { label: t("received"), color: MAGNITUDE },
		expenses: { label: t("expenses"), color: "var(--destructive)" },
		result: { label: t("result"), color: "var(--chart-2)" },
	} satisfies ChartConfig;
	return (
		<ChartContainer config={config} className="aspect-auto h-72 w-full">
			<ComposedChart data={months} barCategoryGap="25%" margin={rtl ? { top: 8, right: -8, left: 0, bottom: 0 } : { top: 8, right: 0, left: -8, bottom: 0 }}>
				<CartesianGrid vertical={false} />
				<XAxis
					dataKey="month"
					reversed={rtl}
					tickLine={false}
					axisLine={false}
					tickMargin={10}
					tickFormatter={(m: string) => monthTitle(m, format, true)}
					className="text-[10px]"
				/>
				<YAxis tickLine={false} axisLine={false} width={48} orientation={rtl ? "right" : "left"} tickFormatter={(v: number) => axis(v, intlLocale(locale))} />
				<ChartTooltip
					cursor={{ fill: "var(--muted)", radius: 4 }}
					content={
						<ChartTooltipContent
							indicator="line"
							formatter={(value, name) => (
								<span className="flex w-full justify-between gap-4">
									<span className="text-muted-foreground">{config[name as keyof typeof config]?.label}</span>
									<span className="font-medium tabular-nums">{format.mad(Number(value))}</span>
								</span>
							)}
							labelFormatter={(_, payload) => monthTitle(payload[0]?.payload.month, format)}
						/>
					}
				/>
				<ChartLegend content={<ChartLegendContent />} />
				<Bar dataKey="received" isAnimationActive={false} fill="var(--color-received)" radius={[4, 4, 0, 0]} maxBarSize={22} />
				<Bar dataKey="expenses" isAnimationActive={false} fill="var(--color-expenses)" radius={[4, 4, 0, 0]} maxBarSize={22} />
				<Line dataKey="result" isAnimationActive={false} type="monotone" stroke="var(--color-result)" strokeWidth={2} dot={{ r: 3 }} />
			</ComposedChart>
		</ChartContainer>
	);
}

/** The same numbers month by month, with the total. */
export function ResultTable({ months, total }: { months: ResultMonth[]; total: { received: number; expenses: number; result: number } }) {
	const t = useTranslations("expenses.result");
	const format = useFormat();
	const cell = "py-2 text-end";
	const resultCell = (v: number) => cn(cell, "font-medium", v < 0 && "text-destructive");
	return (
		<table className="w-full text-sm tabular-nums">
			<thead className="text-muted-foreground text-xs">
				<tr>
					<th className="py-2 text-start font-medium">{t("month")}</th>
					<th className="py-2 text-end font-medium">{t("received")}</th>
					<th className="py-2 text-end font-medium">{t("expenses")}</th>
					<th className="py-2 text-end font-medium">{t("result")}</th>
				</tr>
			</thead>
			<tbody className="divide-y">
				{months.map((m) => (
					<tr key={m.month}>
						<td className="py-2">{monthTitle(m.month, format)}</td>
						<td className={cell}>{format.mad(m.received)}</td>
						<td className={cell}>{format.mad(m.expenses)}</td>
						<td className={resultCell(m.result)}>{format.mad(m.result)}</td>
					</tr>
				))}
			</tbody>
			<tfoot className="border-t font-medium">
				<tr>
					<td className="py-2">{t("total")}</td>
					<td className={cell}>{format.mad(total.received)}</td>
					<td className={cell}>{format.mad(total.expenses)}</td>
					<td className={resultCell(total.result)}>{format.mad(total.result)}</td>
				</tr>
			</tfoot>
		</table>
	);
}
