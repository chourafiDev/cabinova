"use client";

import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { EmptyValue } from "@/components/empty-value";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { AppointmentStatusBadge } from "@/components/appointment-status-badge";
import { useCurrentUser } from "@/components/current-user";
import {
	IconCalendarCheck,
	IconCalendarRemove,
	IconChart,
	IconCheckCircle,
	IconLock,
	IconWallet,
	IconReceipt,
	IconSpinner,
	IconWarning,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard } from "../../_components/kpi-card";
import { VisitSheet } from "../../appointments/_components/visit-sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableColumns } from "@/components/table-columns";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";
import type { AppointmentStatus } from "@/lib/appointments";
import { formatFileNumber } from "@/lib/patients";
import { type Desk, type PaymentMethod, parseMad } from "@/lib/payments";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { CheckoutDialog } from "./checkout-dialog";
import { can } from "@/lib/permissions";

/** How a visit stands: nothing billed yet, settled, partly paid, owed. */
function Settlement({ total, paid, balance }: { total: number | null; paid: number; balance: number | null }) {
	const t = useTranslations("payments.settlement");
	const { mad } = useFormat();
	const tone = (className: string, label: string) => (
		<Badge variant="outline" className={cn("border-transparent font-normal", className)}>
			{label}
		</Badge>
	);
	if (total === null || balance === null) return tone("bg-muted text-muted-foreground", t("toBill"));
	if (total === 0) return tone("bg-muted text-muted-foreground", t("free"));
	if (balance < 0) return tone("bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300", t("overpaid", { amount: mad(-balance) }));
	// What was paid (Reste, beside, says what is left).
	if (balance === 0)
		return tone("bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300", t("paidAll", { amount: mad(paid) }));
	if (paid > 0) return tone("bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300", t("paidPart", { amount: mad(paid) }));
	return tone("bg-destructive/10 text-destructive", t("unpaid"));
}

/** What is still owed: amber, grey at 0; nothing before the acts are saved. */
function Rest({ balance }: { balance: number | null }) {
	const { mad } = useFormat();
	if (balance === null) return <EmptyValue kind="notBilled" />;
	return (
		<span className={cn("tabular-nums", balance > 0 ? "font-medium text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
			{mad(Math.max(0, balance))}
		</span>
	);
}

/**
 * Caisse du jour, for the whole staff: today's visits in the space and
 * what each still owes, and the day's close.
 */
export function CashDesk({ spaceName }: { spaceName: string | null }) {
	const user = useCurrentUser();
	const mayCollect = can(user, "collect");
	const desk = useQuery({ queryKey: ["desk"], queryFn: () => api<Desk>("/cashier/today") });
	const [checkout, setCheckout] = useState<string | null>(null);
	const [viewing, setViewing] = useState<string | null>(null);
	const [closing, setClosing] = useState(false);
	const t = useTranslations("payments.desk");
	const format = useFormat();
	const { mad, clock: time } = format;

	if (!desk.data) {
		return (
			<div className="grid gap-4">
				<Skeleton className="h-12" />
				<Skeleton className="h-64" />
				{desk.error && <p className="text-destructive text-sm">{desk.error.message}</p>}
			</div>
		);
	}
	const { visits, closed, day, summary } = desk.data;
	const today = t("kpi.today");

	return (
		<div className="grid gap-4">
			<div className="bg-card flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
				<div>
					<p className="font-medium first-letter:uppercase">{format.date(`${day}T12:00:00`, { weekday: "long", year: undefined })}</p>
					<p className="text-muted-foreground text-sm">
						{closed
							? closed.closedBy
								? t("closedAtBy", { time: time(closed.closedAt), name: closed.closedBy })
								: t("closedAt", { time: time(closed.closedAt) })
							: `${t("open")}${spaceName ? ` · ${spaceName}` : ""}`}
					</p>
				</div>
				{closed ? (
					<Badge variant="outline" className="gap-1.5 font-normal">
						<IconLock className="size-3" /> {t("closed")}
					</Badge>
				) : (
					can(user, "cashClose") && (
						<Button variant="outline" onClick={() => setClosing(true)}>
							<IconLock /> {t("close")}
						</Button>
					)
				)}
			</div>

			{summary && (
				<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
					<KpiCard icon={IconWallet} title={t("kpi.received")} value={mad(summary.received)} period={today} hint={t("kpi.receivedHint")} />
					<KpiCard icon={IconCalendarCheck} title={t("kpi.visits")} value={summary.visits} period={today} hint={t("kpi.visitsHint")} />
					<KpiCard
						icon={IconCalendarRemove}
						title={t("kpi.cancelled")}
						value={summary.cancelled}
						period={today}
						hint={t("kpi.cancelledHint")}
					/>
					<KpiCard
						icon={IconChart}
						title={t("kpi.rate")}
						value={summary.billed > 0 ? `${Math.round((summary.collected / summary.billed) * 100)} %` : <EmptyValue kind="noData" className="text-base" />}
						period={summary.billedVisits > 0 ? t("kpi.paidVisits", { paid: summary.paidVisits, count: summary.billedVisits }) : today}
						hint={t("kpi.rateHint", { collected: mad(summary.collected), billed: mad(summary.billed) })}
					/>
				</div>
			)}

			<section className={FRAME}>
				<div className={FRAME_HEADER}>
					<h2 className="text-sm font-medium">{t("visits")}</h2>
					{visits.length > 0 && (
						<TableColumns
							table="cash-desk"
							columns={[
								{ id: "time", label: t("time") },
								{ id: "cashier", label: t("cashier") },
								{ id: "appointment", label: t("appointment") },
								{ id: "amount", label: t("amount") },
								{ id: "settlement", label: t("settlement") },
								{ id: "rest", label: t("rest") },
							]}
						/>
					)}
				</div>
				<div className={SHEET}>
				{visits.length === 0 ? (
					<div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
						<IconCalendarCheck className="text-muted-foreground size-6" />
						<p className="font-medium">{t("noVisits")}</p>
						<p className="text-muted-foreground text-sm">{t("noVisitsHint")}</p>
					</div>
				) : (
					<Table data-table="cash-desk">
						<TableHeader>
							<TableRow>
								<TableHead data-col="time" className="w-16">{t("time")}</TableHead>
								<TableHead>{t("patient")}</TableHead>
								<TableHead data-col="cashier" className="hidden md:table-cell">{t("cashier")}</TableHead>
								<TableHead data-col="appointment" className="hidden lg:table-cell">{t("appointment")}</TableHead>
								<TableHead data-col="amount" className="text-end">{t("amount")}</TableHead>
								<TableHead data-col="settlement">{t("settlement")}</TableHead>
								<TableHead data-col="rest" className="text-end">{t("rest")}</TableHead>
								<TableHead className="w-28" />
							</TableRow>
						</TableHeader>
						<TableBody>
							{visits.map((v) => {
								const owed = v.balance === null || v.balance > 0;
								return (
									<TableRow key={v.id}>
										<TableCell data-col="time" className="tabular-nums">{time(v.startsAt)}</TableCell>
										<TableCell>
											<div className="font-medium">
												{v.patient.firstName} {v.patient.lastName}
											</div>
											<div className="text-muted-foreground text-xs tabular-nums">{formatFileNumber(v.patient.fileNumber)}</div>
										</TableCell>
										<TableCell data-col="cashier" className="text-muted-foreground hidden md:table-cell">
											{v.cashier ?? <EmptyValue kind="notCollected" />}
										</TableCell>
										<TableCell data-col="appointment" className="hidden lg:table-cell">
											<AppointmentStatusBadge status={v.status as AppointmentStatus} />
										</TableCell>
										<TableCell data-col="amount" className="text-end tabular-nums">{v.total === null ? <EmptyValue kind="notBilled" /> : mad(v.total)}</TableCell>
										<TableCell data-col="settlement">
											<Settlement total={v.total} paid={v.paid} balance={v.balance} />
										</TableCell>
										<TableCell data-col="rest" className="text-end whitespace-nowrap">
											<Rest balance={v.balance} />
										</TableCell>
										<TableCell className="text-end">
											<Button
													size="sm"
													variant={owed && !closed && mayCollect ? "default" : "outline"}
													// Voir: the visit's details, read only; only Encaisser opens the checkout.
													onClick={() => (owed && !closed && mayCollect ? setCheckout(v.id) : setViewing(v.id))}
												>
												{owed && !closed && mayCollect ? (
													<>
														<IconReceipt /> {t("collect")}
													</>
												) : (
													t("view")
												)}
											</Button>
										</TableCell>
									</TableRow>
								);
							})}
						</TableBody>
					</Table>
				)}
				</div>
			</section>

			<CheckoutDialog appointmentId={checkout} onOpenChange={(o) => !o && setCheckout(null)} />
			<VisitSheet appointmentId={viewing} onOpenChange={(o) => !o && setViewing(null)} />
			<CloseDialog open={closing} onOpenChange={setClosing} owner={can(user, "cashReports")} />
		</div>
	);
}

type CloseResult = {
	closedAt: string;
	expected?: Record<PaymentMethod, number>;
	countedCash?: number;
	difference?: number;
};

/**
 * Clôture: the cash is counted blind; once closed, nothing moves that day.
 * The owner gets the expected amounts and the difference right away.
 */
function CloseDialog({ open, onOpenChange, owner }: { open: boolean; onOpenChange: (open: boolean) => void; owner: boolean }) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [counted, setCounted] = useState("");
	const [note, setNote] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [pending, setPending] = useState(false);
	const [result, setResult] = useState<CloseResult | null>(null);
	const t = useTranslations("payments.closing");
	const methods = useTranslations("payments.methods");
	const { mad } = useFormat();

	const close = async (e: React.FormEvent) => {
		e.preventDefault();
		const value = parseMad(counted || "");
		if (value === null) return setError(t("countError"));
		setPending(true);
		setError(null);
		try {
			const res = await api<CloseResult>("/cashier/close", {
				method: "POST",
				body: JSON.stringify({ countedCash: value, note: note.trim() || undefined }),
			});
			await queryClient.invalidateQueries({ queryKey: ["desk"] });
			router.refresh();
			if (owner) setResult(res);
			else {
				toast.success(t("done"));
				onOpenChange(false);
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : t("error"));
		} finally {
			setPending(false);
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(o) => {
				onOpenChange(o);
				if (!o) {
					setResult(null);
					setCounted("");
					setNote("");
				}
			}}
		>
			<DialogContent className="sm:max-w-md">
				{result?.expected ? (
					<div className="grid gap-4">
						<DialogHeader>
							<DialogTitle>{t("done")}</DialogTitle>
							<DialogDescription>{t("doneHint")}</DialogDescription>
						</DialogHeader>
						<dl className="grid gap-1.5 text-sm">
							{(Object.keys(result.expected) as PaymentMethod[]).map((m) => (
								<div key={m} className="flex justify-between">
									<dt className="text-muted-foreground">{t("expected", { method: methods(m) })}</dt>
									<dd className="tabular-nums">{mad(result.expected![m])}</dd>
								</div>
							))}
							<div className="flex justify-between border-t pt-1.5">
								<dt className="text-muted-foreground">{t("countedCash")}</dt>
								<dd className="tabular-nums">{mad(result.countedCash!)}</dd>
							</div>
							<div className="flex items-center justify-between font-medium">
								<dt>{t("difference")}</dt>
								<dd className="flex items-center gap-1.5 tabular-nums">
									{result.difference === 0 ? (
										<IconCheckCircle className="size-4 text-emerald-600" />
									) : (
										<IconWarning className="size-4 text-amber-600" />
									)}
									{result.difference! > 0 ? "+" : ""}
									{mad(result.difference!)}
								</dd>
							</div>
						</dl>
						<DialogFooter>
							<Button onClick={() => onOpenChange(false)}>{t("finish")}</Button>
						</DialogFooter>
					</div>
				) : (
					<form onSubmit={close} noValidate className="grid gap-4">
						<DialogHeader>
							<DialogTitle>{t("title")}</DialogTitle>
							<DialogDescription>
								{t("description")}
							</DialogDescription>
						</DialogHeader>
						<Field data-invalid={!!error}>
							<FieldLabel htmlFor="counted-cash">{t("countedCash")}</FieldLabel>
							<div className="relative">
								<Input
									id="counted-cash"
									autoFocus
									inputMode="decimal"
									value={counted}
									placeholder="0"
									aria-invalid={!!error}
									onChange={(e) => setCounted(e.target.value)}
									className="pe-12 text-end text-base font-medium tabular-nums"
								/>
								<span className="text-muted-foreground pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-sm">
									MAD
								</span>
							</div>
							{!owner && (
								<FieldDescription>{t("ownerSees")}</FieldDescription>
							)}
							{error && <p className="text-destructive text-sm">{error}</p>}
						</Field>
						<Field>
							<FieldLabel htmlFor="close-note">{t("note")}</FieldLabel>
							<Textarea id="close-note" value={note} maxLength={500} rows={2} onChange={(e) => setNote(e.target.value)} />
						</Field>
						<DialogFooter>
							<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
								{t("cancel")}
							</Button>
							<Button type="submit" disabled={pending}>
								{pending ? <IconSpinner className="animate-spin" /> : <IconLock />} {t("submit")}
							</Button>
						</DialogFooter>
					</form>
				)}
			</DialogContent>
		</Dialog>
	);
}
