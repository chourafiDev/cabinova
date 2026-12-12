"use client";

import { moroccoDay } from "@cabinova/morocco-time";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { IconCalendarCheck } from "@/components/icons";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DueExpense } from "@/lib/expenses";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { RecordDialog } from "./record-dialog";

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** « À enregistrer », on top of the Charges page while some are due: each month of a recurring charge that is due, oldest first. */
export function DuesList({ dues, multiSpace }: { dues: DueExpense[]; multiSpace: boolean }) {
	const t = useTranslations("expenses.dues");
	const format = useFormat();
	const [recording, setRecording] = useState<DueExpense | null>(null);
	const today = moroccoDay();

	const total = dues.reduce((sum, d) => sum + d.amount, 0);
	return (
		<section id="dues" className={cn(FRAME, "scroll-mt-20")}>
			<header className={FRAME_HEADER}>
				<div className="grid min-w-0 flex-1 leading-tight">
					<h2 className="flex items-center gap-2 text-sm font-medium">
						<IconCalendarCheck className="text-warning-strong size-4" />
						{t("title")}
					</h2>
					<p className="text-muted-foreground mt-0.5 text-xs">{t("hint")}</p>
				</div>
				<span className="text-muted-foreground text-sm tabular-nums">
					{t("total", { count: dues.length, amount: format.mad(total) })}
				</span>
			</header>
			<ul className={cn(SHEET, "divide-y")}>
				{dues.map((d) => (
					<li key={`${d.recurringId}-${d.month}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
						<div className="grid min-w-0 flex-1 gap-0.5">
							<p className="flex flex-wrap items-center gap-2 font-medium">
								<span className="truncate">
									{d.type} · {d.payee}
								</span>
								{d.late ? (
									<Badge variant="destructive">{t("late")}</Badge>
								) : (
									d.dueOn === today && <Badge variant="secondary">{t("today")}</Badge>
								)}
							</p>
							<p className="text-muted-foreground text-sm">
								{capitalize(format.date(`${d.month}-01`, { day: undefined }))}
								{" · "}
								{t("dueOn", { date: format.date(d.dueOn, { month: "short" }) })}
								{multiSpace && ` · ${d.space.name}`}
							</p>
						</div>
						<span className="font-medium tabular-nums">{format.mad(d.amount)}</span>
						<Button size="sm" onClick={() => setRecording(d)}>
							{t("record")}
						</Button>
					</li>
				))}
			</ul>
			<RecordDialog due={recording} onClose={() => setRecording(null)} />
		</section>
	);
}
