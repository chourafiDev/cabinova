"use client";

import { moroccoDay } from "@cabinova/morocco-time";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { DatePicker } from "@/components/date-picker";
import {
	IconAlertCircle,
	IconArrowLeft,
	IconCheckCircle,
	IconEdit,
	IconLock,
	IconMoreVertical,
	IconPrinter,
	IconRefresh,
	IconSearch,
	IconSpinner,
	IconTrash,
	IconWallet,
} from "@/components/icons";
import { FRAME, FRAME_HEADER, Panel, SHEET } from "@/components/panel";
import { usePrintDialog } from "@/components/print-dialog";
import { StatusPill } from "@/components/status-pill";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api-client";
import { fold, initials } from "@/lib/format";
import { monthLabel, type Payslip, type PayRun, RUN_STATUS_TONE } from "@/lib/hr";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { PayslipSheet } from "./payslip-sheet";

type Action = "validate" | "pay" | "reopen" | "delete";

/**
 * A month's payroll: every employee's payslip in a table (editable while
 * the month is a draft), the totals and what to check beside it, and the
 * actions that move the month on (validate → paid, or reopen).
 */
export function PayRunView({ run }: { run: PayRun }) {
	const t = useTranslations("hr.payroll");
	const fmt = useFormat();
	const router = useRouter();
	const openPrint = usePrintDialog();
	const [q, setQ] = useState("");
	const [editing, setEditing] = useState<Payslip | null>(null);
	const [confirm, setConfirm] = useState<Action | null>(null);
	const [paidOn, setPaidOn] = useState(moroccoDay());
	const [busy, setBusy] = useState(false);
	const draft = run.status === "draft";
	const month = monthLabel(run.year, run.month, fmt.date);
	const shown = run.payslips.filter((p) => fold(p.name).includes(fold(q.trim())));
	const { checks, totals } = run;
	const toCheck = (["noSalary", "noCnss", "negativeNet", "missing"] as const)
		.map((key) => ({ key, count: checks[key] }))
		.filter((c) => c.count > 0);

	const act = async (action: Action | "sync") => {
		setBusy(true);
		try {
			if (action === "delete") {
				await api(`/payroll/runs/${run.id}`, { method: "DELETE" });
				toast.success(t("run.deleted"));
				router.push("/payroll");
				return;
			}
			if (action === "sync") {
				const r = await api<{ added: number }>(`/payroll/runs/${run.id}/sync`, { method: "POST" });
				toast.success(t("run.added", { count: r.added }));
			} else {
				await api(`/payroll/runs/${run.id}/status`, {
					method: "POST",
					body: JSON.stringify(action === "pay" ? { action, paidOn } : { action }),
				});
				toast.success(t(action === "validate" ? "run.validated" : action === "pay" ? "run.paid" : "run.reopened"));
			}
			setConfirm(null);
			router.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : String(err));
		} finally {
			setBusy(false);
		}
	};

	const subtitle =
		run.status === "paid" && run.paidOn
			? t("run.paidOn", { date: fmt.date(`${run.paidOn}T12:00:00`) })
			: run.validatedBy && run.validatedAt
				? t("run.validatedBy", { name: run.validatedBy, date: fmt.date(run.validatedAt) })
				: t("kpi.employees", { count: totals.employees });

	return (
		<div className="grid gap-4">
			<header className="grid gap-3">
				<Link href="/payroll" className="text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-1.5 text-sm">
					<IconArrowLeft className="size-4 rtl:rotate-180" /> {t("run.back")}
				</Link>
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="flex items-center gap-3">
						<span className="bg-brand flex size-9 items-center justify-center rounded-full text-white">
							<IconWallet className="size-4" />
						</span>
						<div className="grid gap-0.5">
							<h1 className="flex flex-wrap items-center gap-2 text-lg leading-tight font-semibold">
								{t("run.title", { month })}
								<StatusPill tone={RUN_STATUS_TONE[run.status]}>
									{t(`status.${run.status}`)}
								</StatusPill>
							</h1>
							<p className="text-muted-foreground text-sm">{subtitle}</p>
						</div>
					</div>
					<div className="flex items-center gap-2">
						{draft && (
							<Button
								variant="highlight"
								onClick={() => setConfirm("validate")}
								disabled={busy || run.payslips.length === 0 || checks.negativeNet > 0}
							>
								<IconCheckCircle /> {t("run.validate")}
							</Button>
						)}
						{run.status === "validated" && (
							<Button variant="highlight" onClick={() => setConfirm("pay")} disabled={busy}>
								<IconCheckCircle /> {t("run.pay")}
							</Button>
						)}
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button variant="outline" size="icon" aria-label={t("run.actions")} title={t("run.actions")}>
									<IconMoreVertical />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end">
								{!draft && (
									<DropdownMenuItem onSelect={() => setConfirm("reopen")}>
										<IconRefresh /> {t("run.reopen")}
									</DropdownMenuItem>
								)}
								{draft && (
									<DropdownMenuItem variant="destructive" onSelect={() => setConfirm("delete")}>
										<IconTrash /> {t("run.delete")}
									</DropdownMenuItem>
								)}
							</DropdownMenuContent>
						</DropdownMenu>
					</div>
				</div>
			</header>

			<div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
				<section className={FRAME}>
					<div className={FRAME_HEADER}>
						<div className="relative w-full max-w-xs">
							<IconSearch className="text-muted-foreground pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2" />
							<Input
								value={q}
								onChange={(e) => setQ(e.target.value)}
								placeholder={t("run.search")}
								aria-label={t("run.search")}
								className="bg-card h-8 ps-8"
							/>
						</div>
						{!draft && (
							<p className="text-muted-foreground flex items-center gap-1.5 text-xs">
								<IconLock className="size-3.5" /> {t("run.locked")}
							</p>
						)}
					</div>
					<div className={SHEET}>
						{run.payslips.length === 0 ? (
							<p className="text-muted-foreground px-4 py-12 text-center text-sm">{t("run.noPayslips")}</p>
						) : (
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead className="ps-4">{t("run.col.employee")}</TableHead>
										<TableHead className="hidden text-end md:table-cell">{t("run.col.base")}</TableHead>
										<TableHead className="hidden text-end xl:table-cell">{t("run.col.additions")}</TableHead>
										<TableHead className="hidden text-end xl:table-cell">{t("run.col.absences")}</TableHead>
										<TableHead className="hidden text-end sm:table-cell">{t("run.col.gross")}</TableHead>
										<TableHead className="hidden text-end lg:table-cell">{t("run.col.deductions")}</TableHead>
										<TableHead className="hidden text-end xl:table-cell">{t("run.col.advances")}</TableHead>
										<TableHead className="text-end">{t("run.col.net")}</TableHead>
										<TableHead className="w-20 pe-3" />
									</TableRow>
								</TableHeader>
								<TableBody>
									{shown.map((p) => (
										<TableRow key={p.id}>
											<TableCell className="ps-4">
												<span className="flex items-center gap-2.5">
													<Avatar className="size-8 rounded-full">
														<AvatarFallback className="bg-brand/10 text-brand rounded-full text-[11px] font-medium">
															{initials(p.name)}
														</AvatarFallback>
													</Avatar>
													<span className="grid min-w-0 leading-tight">
														<span className="truncate font-medium">{p.name}</span>
														<span className="text-muted-foreground truncate text-xs">{p.position}</span>
													</span>
												</span>
											</TableCell>
											<TableCell className="hidden text-end whitespace-nowrap tabular-nums md:table-cell">{fmt.mad(p.baseSalary)}</TableCell>
											<TableCell className="hidden text-end whitespace-nowrap tabular-nums xl:table-cell">
												{p.bonuses + p.overtime ? (
													<span className="text-green">+{fmt.mad(p.bonuses + p.overtime)}</span>
												) : (
													<Dash />
												)}
											</TableCell>
											<TableCell className="hidden text-end whitespace-nowrap tabular-nums xl:table-cell">
												{p.absences ? <span className="text-destructive">−{fmt.mad(p.absences)}</span> : <Dash />}
											</TableCell>
											<TableCell className="hidden text-end whitespace-nowrap tabular-nums sm:table-cell">{fmt.mad(p.gross)}</TableCell>
											<TableCell className="text-muted-foreground hidden text-end whitespace-nowrap tabular-nums lg:table-cell">
												{fmt.mad(p.cnss + p.incomeTax)}
											</TableCell>
											<TableCell className="hidden text-end whitespace-nowrap tabular-nums xl:table-cell">
												{p.advances ? <span className="text-destructive">−{fmt.mad(p.advances)}</span> : <Dash />}
											</TableCell>
											<TableCell className={cn("text-end font-semibold whitespace-nowrap tabular-nums", p.net < 0 && "text-destructive")}>
												{fmt.mad(p.net)}
											</TableCell>
											<TableCell className="pe-3 text-end">
												<span className="inline-flex">
													{draft && (
														<Button
															variant="ghost"
															size="icon"
															className="size-8"
															aria-label={t("run.edit", { name: p.name })}
															title={t("run.edit", { name: p.name })}
															onClick={() => setEditing(p)}
														>
															<IconEdit />
														</Button>
													)}
													<Button
														variant="ghost"
														size="icon"
														className="size-8"
														aria-label={t("run.print", { name: p.name })}
														title={t("run.print", { name: p.name })}
														onClick={() => openPrint(`/bulletins-paie/${p.id}`)}
													>
														<IconPrinter />
													</Button>
												</span>
											</TableCell>
										</TableRow>
									))}
								</TableBody>
								<TableFooter>
									<TableRow className="font-medium">
										<TableCell className="ps-4">{t("kpi.employees", { count: totals.employees })}</TableCell>
										<TableCell className="hidden md:table-cell" />
										<TableCell className="hidden text-end whitespace-nowrap tabular-nums xl:table-cell">
											{fmt.mad(totals.bonuses + totals.overtime)}
										</TableCell>
										<TableCell className="hidden text-end whitespace-nowrap tabular-nums xl:table-cell">{fmt.mad(totals.absences)}</TableCell>
										<TableCell className="hidden text-end whitespace-nowrap tabular-nums sm:table-cell">{fmt.mad(totals.gross)}</TableCell>
										<TableCell className="hidden text-end whitespace-nowrap tabular-nums lg:table-cell">
											{fmt.mad(totals.cnss + totals.incomeTax)}
										</TableCell>
										<TableCell className="hidden text-end whitespace-nowrap tabular-nums xl:table-cell">{fmt.mad(totals.advances)}</TableCell>
										<TableCell className="text-end font-semibold whitespace-nowrap tabular-nums">{fmt.mad(totals.net)}</TableCell>
										<TableCell />
									</TableRow>
								</TableFooter>
							</Table>
						)}
					</div>
				</section>

				<aside className="grid gap-4 lg:sticky lg:top-4">
					<Panel title={t("run.summary")} description={t("kpi.employees", { count: totals.employees })} padded={false}>
						<dl className="divide-y text-sm">
							<Row label={t("run.totalGross")} value={fmt.mad(totals.gross)} />
							<Row label={t("run.totalCnss")} value={`− ${fmt.mad(totals.cnss)}`} muted />
							<Row label={t("run.totalIncomeTax")} value={`− ${fmt.mad(totals.incomeTax)}`} muted />
							<Row label={t("run.totalAdvances")} value={`− ${fmt.mad(totals.advances)}`} muted />
							<div className="bg-brand/5 flex items-baseline justify-between gap-3 px-4 py-3">
								<dt className="font-medium">{t("run.totalNet")}</dt>
								<dd className="text-brand text-lg font-semibold tabular-nums">{fmt.mad(totals.net)}</dd>
							</div>
						</dl>
					</Panel>

					{draft && (
						<Panel title={t("run.checks")} padded={false}>
							{toCheck.length === 0 ? (
								<p className="text-green flex items-center gap-2 px-4 py-3 text-sm">
									<IconCheckCircle className="size-4" /> {t("run.allGood")}
								</p>
							) : (
								<ul className="divide-y text-sm">
									{toCheck.map((c) => (
										<li key={c.key} className="flex items-center gap-2.5 px-4 py-3">
											<span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
												<IconAlertCircle className="size-3.5" />
											</span>
											<span className="flex-1 leading-snug">{t(`run.${c.key}`, { count: c.count })}</span>
											{c.key === "missing" && (
												<Button size="sm" variant="outline" className="h-7" disabled={busy} onClick={() => act("sync")}>
													{t("run.add")}
												</Button>
											)}
										</li>
									))}
								</ul>
							)}
						</Panel>
					)}
				</aside>
			</div>

			<PayslipSheet payslip={editing} month={month} onClose={() => setEditing(null)} />

			<ConfirmDialog
				open={confirm === "validate"}
				title={t("run.validate")}
				description={t("run.validateHint")}
				confirm={t("run.validate")}
				busy={busy}
				onConfirm={() => act("validate")}
				onClose={() => setConfirm(null)}
			/>
			<ConfirmDialog
				open={confirm === "reopen"}
				title={t("run.reopenTitle")}
				description={t("run.reopenHint")}
				confirm={t("run.reopen")}
				busy={busy}
				onConfirm={() => act("reopen")}
				onClose={() => setConfirm(null)}
			/>
			<ConfirmDialog
				open={confirm === "delete"}
				title={t("run.deleteTitle", { month })}
				description={t("run.deleteHint")}
				confirm={t("run.delete")}
				destructive
				busy={busy}
				onConfirm={() => act("delete")}
				onClose={() => setConfirm(null)}
			/>
			<Dialog open={confirm === "pay"} onOpenChange={(o) => !o && setConfirm(null)}>
				<DialogContent className="sm:max-w-sm">
					<DialogHeader>
						<DialogTitle>{t("run.payTitle")}</DialogTitle>
						<DialogDescription>{t("run.title", { month })}</DialogDescription>
					</DialogHeader>
					<Field>
						<FieldLabel htmlFor="payroll-paid-on">{t("run.paidOnLabel")}</FieldLabel>
						<DatePicker id="payroll-paid-on" value={paidOn} onChange={setPaidOn} max={moroccoDay()} />
						<FieldDescription>{t("run.payHint")}</FieldDescription>
					</Field>
					<DialogFooter>
						<Button type="button" variant="outline" onClick={() => setConfirm(null)}>
							{t("run.cancel")}
						</Button>
						<Button type="button" disabled={busy || !paidOn} onClick={() => act("pay")}>
							{busy && <IconSpinner className="animate-spin" />} {t("run.pay")}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}

function ConfirmDialog({
	open,
	title,
	description,
	confirm,
	destructive,
	busy,
	onConfirm,
	onClose,
}: {
	open: boolean;
	title: string;
	description: string;
	confirm: string;
	destructive?: boolean;
	busy: boolean;
	onConfirm: () => void;
	onClose: () => void;
}) {
	const t = useTranslations("hr.payroll.run");
	return (
		<Dialog open={open} onOpenChange={(o) => !o && onClose()}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>
				<DialogFooter>
					<Button type="button" variant="outline" onClick={onClose}>
						{t("cancel")}
					</Button>
					<Button type="button" variant={destructive ? "destructive" : "default"} disabled={busy} onClick={onConfirm}>
						{busy && <IconSpinner className="animate-spin" />} {confirm}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
	return (
		<div className="flex items-baseline justify-between gap-3 px-4 py-2.5">
			<dt className="text-muted-foreground">{label}</dt>
			<dd className={cn("tabular-nums", muted && "text-muted-foreground")}>{value}</dd>
		</div>
	);
}

/** Nothing for this item: a faint dash keeps the column readable. */
function Dash() {
	return <span className="text-muted-foreground/50">—</span>;
}
