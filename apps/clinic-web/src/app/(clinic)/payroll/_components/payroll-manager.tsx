"use client";

import { moroccoDay } from "@cabinova/morocco-time";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconMoney, IconPlus, IconReceipt, IconSpinner, IconWallet } from "@/components/icons";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api-client";
import { monthDate, monthLabel, type PayRunRow, RUN_STATUS_TONE } from "@/lib/hr";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { KpiCard } from "../../_components/kpi-card";

/** The pay months: the latest one's totals as KPIs, then every month. */
export function PayrollManager({ runs }: { runs: PayRunRow[] }) {
	const t = useTranslations("hr.payroll");
	const fmt = useFormat();
	const [creating, setCreating] = useState(false);
	const latest = runs[0];
	const month = (r: { year: number; month: number }) => monthLabel(r.year, r.month, fmt.date);
	const period = latest ? `${month(latest)} · ${t("kpi.employees", { count: latest.employees })}` : t("kpi.none");

	const kpis = [
		{ key: "net", icon: IconWallet, tone: 1, value: latest?.net ?? 0 },
		{ key: "gross", icon: IconMoney, tone: 2, value: latest?.gross ?? 0 },
		{ key: "cnss", icon: IconReceipt, tone: 3, value: latest?.cnss ?? 0 },
		{ key: "incomeTax", icon: IconReceipt, tone: undefined, value: latest?.incomeTax ?? 0 },
	] as const;

	return (
		<div className="grid gap-4">
			<header className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex items-center gap-3">
					<span className="bg-brand flex size-9 items-center justify-center rounded-full text-white">
						<IconMoney className="size-4" />
					</span>
					<div>
						<h1 className="text-lg leading-tight font-semibold">{t("title")}</h1>
						<p className="text-muted-foreground text-sm">{t("subtitle")}</p>
					</div>
				</div>
				<Button variant="highlight" onClick={() => setCreating(true)}>
					<IconPlus /> {t("new")}
				</Button>
			</header>

			<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
				{kpis.map(({ key, value, ...k }) => (
					<KpiCard key={key} title={t(`kpi.${key}`)} hint={t(`kpi.${key}Hint`)} value={fmt.mad(value)} period={period} {...k} />
				))}
			</div>

			<section className={FRAME}>
				<div className={FRAME_HEADER}>
					<h2 className="text-sm font-medium">{t("list.title")}</h2>
					<span className="text-muted-foreground text-xs tabular-nums">{runs.length}</span>
				</div>
				<div className={SHEET}>
					{runs.length === 0 ? (
						<div className="grid justify-items-center gap-2 px-4 py-12 text-center">
							<span className="bg-brand/10 text-brand flex size-10 items-center justify-center rounded-full">
								<IconWallet className="size-5" />
							</span>
							<p className="text-sm font-medium">{t("list.emptyTitle")}</p>
							<p className="text-muted-foreground max-w-md text-sm">{t("list.emptyHint")}</p>
							<Button size="sm" className="mt-2" onClick={() => setCreating(true)}>
								<IconPlus /> {t("new")}
							</Button>
						</div>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead className="ps-4">{t("list.month")}</TableHead>
									<TableHead className="hidden text-end sm:table-cell">{t("list.employees")}</TableHead>
									<TableHead className="hidden text-end md:table-cell">{t("list.gross")}</TableHead>
									<TableHead className="hidden text-end lg:table-cell">{t("list.cnss")}</TableHead>
									<TableHead className="hidden text-end lg:table-cell">{t("list.incomeTax")}</TableHead>
									<TableHead className="text-end">{t("list.net")}</TableHead>
									<TableHead className="pe-4">{t("list.status")}</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{runs.map((r) => (
									<TableRow key={r.id} className="relative">
										<TableCell className="ps-4">
											{/* The whole row opens the month. */}
											<Link href={`/payroll/${r.id}`} className="font-medium hover:underline after:absolute after:inset-0">
												{month(r)}
											</Link>
										</TableCell>
										<TableCell className="hidden text-end tabular-nums sm:table-cell">{r.employees}</TableCell>
										<TableCell className="hidden text-end whitespace-nowrap tabular-nums md:table-cell">{fmt.mad(r.gross)}</TableCell>
										<TableCell className="text-muted-foreground hidden text-end whitespace-nowrap tabular-nums lg:table-cell">
											{fmt.mad(r.cnss)}
										</TableCell>
										<TableCell className="text-muted-foreground hidden text-end whitespace-nowrap tabular-nums lg:table-cell">
											{fmt.mad(r.incomeTax)}
										</TableCell>
										<TableCell className="text-end font-semibold whitespace-nowrap tabular-nums">{fmt.mad(r.net)}</TableCell>
										<TableCell className="pe-4">
											<span className="flex flex-wrap items-center gap-2">
												<span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", RUN_STATUS_TONE[r.status])}>
													{t(`status.${r.status}`)}
												</span>
												{r.paidOn && (
													<span className="text-muted-foreground hidden text-xs xl:inline">
														{t("list.paidOn", { date: fmt.date(`${r.paidOn}T12:00:00`) })}
													</span>
												)}
											</span>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					)}
				</div>
			</section>

			<NewMonthDialog open={creating} onOpenChange={setCreating} taken={runs} />
		</div>
	);
}

/** Opens a month's payroll; the current month is proposed. */
function NewMonthDialog({ open, onOpenChange, taken }: { open: boolean; onOpenChange: (open: boolean) => void; taken: PayRunRow[] }) {
	const t = useTranslations("hr.payroll");
	const fmt = useFormat();
	const router = useRouter();
	const today = moroccoDay();
	const thisYear = Number(today.slice(0, 4));
	const [year, setYear] = useState(String(thisYear));
	const [month, setMonth] = useState(String(Number(today.slice(5, 7))));
	const [busy, setBusy] = useState(false);
	const years = [thisYear - 1, thisYear, thisYear + 1].map(String);
	const exists = taken.some((r) => r.year === Number(year) && r.month === Number(month));
	const label = monthLabel(Number(year), Number(month), fmt.date);

	const create = async () => {
		setBusy(true);
		try {
			const created = await api<{ id: string }>("/payroll/runs", {
				method: "POST",
				body: JSON.stringify({ year: Number(year), month: Number(month) }),
			});
			toast.success(t("create.created", { month: label }));
			router.push(`/payroll/${created.id}`);
		} catch (err) {
			toast.error(err instanceof Error ? err.message : String(err));
			setBusy(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>{t("create.title")}</DialogTitle>
					<DialogDescription>{t("create.hint")}</DialogDescription>
				</DialogHeader>
				<div className="grid grid-cols-2 gap-3">
					<Field data-invalid={exists}>
						<FieldLabel htmlFor="payroll-month">{t("create.month")}</FieldLabel>
						<Select value={month} onValueChange={setMonth}>
							<SelectTrigger id="payroll-month" className="w-full">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{Array.from({ length: 12 }, (_, i) => String(i + 1)).map((m) => (
									<SelectItem key={m} value={m}>
										{fmt.date(monthDate(2000, Number(m)), { day: undefined, month: "long", year: undefined, timeZone: "UTC" })}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</Field>
					<Field>
						<FieldLabel htmlFor="payroll-year">{t("create.year")}</FieldLabel>
						<Select value={year} onValueChange={setYear}>
							<SelectTrigger id="payroll-year" className="w-full">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{years.map((y) => (
									<SelectItem key={y} value={y}>
										{y}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</Field>
					{exists && <FieldError className="col-span-2">{t("create.exists")}</FieldError>}
				</div>
				<DialogFooter>
					<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
						{t("run.cancel")}
					</Button>
					<Button type="button" disabled={busy || exists} onClick={create}>
						{busy && <IconSpinner className="animate-spin" />} {t("create.submit")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
