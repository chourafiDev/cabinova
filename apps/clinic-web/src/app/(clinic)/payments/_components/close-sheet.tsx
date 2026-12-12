"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PrintLink } from "@/components/print-dialog";
import { IconCheckCircle, IconChevronLeft, IconChevronRight, IconLock, IconPrinter, IconWarning } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SHEET_AT_END, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api-client";
import { formatFileNumber } from "@/lib/patients";
import { type CashClose, type History } from "@/lib/payments";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";

/** The Détail button of a close (a client island in the server table). */
export function CloseDetailButton({ close }: { close: CashClose }) {
	const [open, setOpen] = useState(false);
	const t = useTranslations("payments.closes");
	return (
		<>
			<Button size="sm" className="bg-brand hover:bg-brand/90 text-white" onClick={() => setOpen(true)}>
				{t("detail")}
			</Button>
			<Sheet open={open} onOpenChange={setOpen}>
				<SheetContent className={`w-full gap-0 data-[side=right]:sm:max-w-xl ${SHEET_AT_END}`}>
					{open && <CloseDetail close={close} />}
				</SheetContent>
			</Sheet>
		</>
	);
}

/**
 * A cash close: who closed it and when, the count against what was expected
 * (cash), the other methods, and that day's movements in the space.
 */
function CloseDetail({ close: c }: { close: CashClose }) {
	const t = useTranslations("payments.closes");
	const h = useTranslations("payments.history");
	const payments = useTranslations("payments");
	const empty = useTranslations("common.empty");
	const format = useFormat();
	const { mad } = format;
	const [page, setPage] = useState(1);
	const day = useQuery({
		queryKey: ["close-movements", c.spaceId, c.day, page],
		queryFn: () =>
			api<History>(`/payments?${new URLSearchParams({ from: c.day, to: c.day, space: c.spaceId, page: String(page) })}`),
	});
	const exact = c.difference === 0;
	const time = (iso: string) => format.clock(iso);

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<SheetHeader className="border-b p-5">
				<SheetTitle className="flex items-center gap-2 first-letter:uppercase">
					<IconLock className="text-muted-foreground size-4" />
					{format.date(`${c.day}T12:00:00`, { weekday: "long" })}
				</SheetTitle>
				<SheetDescription>
					{t("closedLine", { space: c.space, by: c.closedBy ?? empty("unknown"), time: time(c.closedAt) })}
				</SheetDescription>
			</SheetHeader>

			<div className="grid min-h-0 flex-1 content-start gap-5 overflow-y-auto p-5">
				{/* The count: what the cash should hold, what was found. */}
				<section className="bg-card overflow-hidden rounded-2xl border">
					<div className="flex items-center gap-3 px-5 py-4">
						<span
							className={cn(
								"flex size-10 shrink-0 items-center justify-center rounded-full ring-4",
								exact
									? "bg-emerald-500/10 text-emerald-600 ring-emerald-500/5 dark:text-emerald-400"
									: "bg-amber-500/10 text-amber-600 ring-amber-500/5 dark:text-amber-400",
							)}
						>
							{exact ? <IconCheckCircle className="size-5" /> : <IconWarning className="size-5" />}
						</span>
						<div className="min-w-0 flex-1">
							<p className="font-semibold">
								{exact ? t("exactLong") : t(c.difference > 0 ? "surplus" : "shortfall", { amount: mad(Math.abs(c.difference)) })}
							</p>
							<p className="text-muted-foreground text-xs">{t("countHint")}</p>
						</div>
						<span
							className={cn(
								"rounded-full px-2.5 py-1 text-xs font-medium",
								exact
									? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
									: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
							)}
						>
							{exact ? t("exact") : `${c.difference > 0 ? "+" : "−"}${mad(Math.abs(c.difference))}`}
						</span>
					</div>
					<dl className="bg-muted/40 grid grid-cols-3 divide-x border-t rtl:divide-x-reverse">
						{[
							{ label: t("expected"), value: mad(c.expected.cash) },
							{ label: t("counted"), value: mad(c.countedCash) },
							{
								label: t("difference"),
								value: exact ? mad(0) : `${c.difference > 0 ? "+" : "−"}${mad(Math.abs(c.difference))}`,
								tone: exact ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300",
							},
						].map((item) => (
							<div key={item.label} className="grid gap-1 px-5 py-3.5">
								<dt className="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">{item.label}</dt>
								<dd className={cn("text-lg font-semibold tabular-nums", item.tone)}>{item.value}</dd>
							</div>
						))}
					</dl>
				</section>

				{c.note && (
					<section className="grid gap-2">
						<h3 className="text-sm font-medium">{t("note")}</h3>
						<p className="bg-muted/50 rounded-lg p-3 text-sm whitespace-pre-line">{c.note}</p>
					</section>
				)}

				<section className="grid gap-2">
					<div className="flex items-baseline justify-between gap-2">
						<h3 className="text-sm font-medium">{h("movements")}</h3>
						{day.data && (
							<span className="text-muted-foreground text-xs">
								{t("movementsCount", { count: day.data.totals.payments })}
								{day.data.totals.refunded > 0 && ` · ${h("refunded")} ${mad(day.data.totals.refunded)}`}
							</span>
						)}
					</div>
					{!day.data ? (
						day.error ? (
							<p className="text-destructive text-sm">{day.error.message}</p>
						) : (
							<Skeleton className="h-40" />
						)
					) : day.data.payments.length === 0 ? (
						<p className="text-muted-foreground rounded-xl border px-4 py-8 text-center text-sm">{h("noMovements")}</p>
					) : (
						<ul className="divide-y rounded-xl border">
							{day.data.payments.map((p) => (
								<li key={p.id} className={cn("flex items-center gap-3 px-4 py-2.5", p.cancelledAt && "text-muted-foreground")}>
									<span className="text-muted-foreground w-12 shrink-0 text-xs tabular-nums">{time(p.receivedAt)}</span>
									<div className="min-w-0 flex-1">
										<p className="truncate text-sm font-medium">
											{p.patient.firstName} {p.patient.lastName}
										</p>
										<p className="text-muted-foreground truncate text-xs">
											{formatFileNumber(p.patient.fileNumber)} · {p.kind === "refund" ? h("refund") : payments(`methods.${p.method}`)}
											{p.receivedBy && ` · ${p.receivedBy}`}
										</p>
									</div>
									<div className="shrink-0 text-end">
										<p className={cn("text-sm font-medium tabular-nums", p.cancelledAt && "line-through")}>
											{p.kind === "refund" ? "−" : ""}
											{mad(p.amount)}
										</p>
										{p.cancelledAt ? (
											<Badge variant="outline" className="font-normal">
												{h("cancelled")}
											</Badge>
										) : (
											p.receiptNumber && (
												<PrintLink
													href={`/receipts/${p.id}`}
													title={h("printReceipt")}
													className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 font-mono text-[11px]"
												>
													<IconPrinter className="size-3" /> {p.receiptNumber}
												</PrintLink>
											)
										)}
									</div>
								</li>
							))}
						</ul>
					)}
					{day.data && day.data.pageCount > 1 && (
						<div className="flex items-center justify-end gap-1">
							<Button variant="outline" size="icon" className="size-8" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label={h("previousPage")}>
								<IconChevronLeft className="rtl:rotate-180" />
							</Button>
							<Button
								variant="outline"
								size="icon"
								className="size-8"
								disabled={page >= day.data.pageCount}
								onClick={() => setPage(page + 1)}
								aria-label={h("nextPage")}
							>
								<IconChevronRight className="rtl:rotate-180" />
							</Button>
						</div>
					)}
				</section>
			</div>
		</div>
	);
}
