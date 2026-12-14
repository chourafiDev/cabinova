"use client";

import { EmptyValue } from "@/components/empty-value";
import { usePatientHref } from "@/lib/use-patient-href";
import { differenceInMinutes, format } from "date-fns";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Abbreviation } from "@/components/act-picker";
import { useCurrentUser } from "@/components/current-user";
import { DatePicker } from "@/components/date-picker";
import { IconFolderOpen, IconReceiptText, IconUserCheck } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableColumns } from "@/components/table-columns";
import type { Appointment } from "@/lib/appointments";
import { dossierHref, formatFileNumber, fullName, sourceLabel } from "@/lib/patients";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { VisitSheet } from "./visit-sheet";
import { useWaiting } from "./use-today";
import { can } from "@/lib/permissions";

/** What is left to pay on a visit: null when settled. */
const dueOf = (a: Appointment) => (a.charge ? Math.max(0, a.charge.total - a.charge.paid) : null);
const settled = (a: Appointment) => a.charge !== null && dueOf(a) === 0;

/** Longer than this is a visit left open by mistake, not a duration worth showing. */
const MAX_VISIT_MINUTES = 8 * 60;

/**
 * Patients vus: the visits the doctor finished ("Terminer") on a day,
 * today unless another is picked, the latest first. The front desk sees what each one owes (acts, réduction, paid)
 * before taking the money; the doctor gets back to a file in one click.
 */
export function SeenToday() {
	const t = useTranslations("agenda.seen");
	const waitingText = useTranslations("agenda.waiting");
	const fmt = useFormat();
	const router = useRouter();
	const pathname = usePathname();
	const params = useSearchParams();
	const today = format(new Date(), "yyyy-MM-dd");
	// The day in the URL (?jour=), so a reload or a shared link keeps it.
	const asked = params.get("jour");
	const day = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked < today ? asked : today;
	const isToday = day === today;
	const pick = (next: string) => {
		const query = new URLSearchParams(params);
		if (!next || next >= today) query.delete("jour");
		else query.set("jour", next);
		router.replace(`${pathname}?${query}`, { scroll: false });
	};
	const { seen, isPending, isError } = useWaiting(isToday ? undefined : day);
	const doctor = can(useCurrentUser(), "medical");
	const [detail, setDetail] = useState<string | null>(null);
	const toCheckOut = seen.filter((a) => !settled(a)).length;

	return (
		<div className="grid gap-4">
			<div className="flex flex-wrap items-center gap-2">
				<DatePicker value={day} onChange={pick} max={today} className="w-56" />
				{!isToday && (
					<Button variant="ghost" size="sm" onClick={() => pick(today)}>
						{t("today")}
					</Button>
				)}
			</div>
			<p className="text-muted-foreground text-sm">
				{!isPending && (isToday ? t("count", { count: seen.length }) : t("countOn", { count: seen.length }))}
				{toCheckOut > 0 && (
					<span className="ms-2 rounded-md bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-800">
						{t("toCheckOut", { count: toCheckOut })}
					</span>
				)}
			</p>

			{isPending ? (
				<div className="bg-card grid gap-2 rounded-xl border p-4">
					{[0, 1, 2].map((i) => (
						<Skeleton key={i} className="h-10 w-full" />
					))}
				</div>
			) : isError ? (
				<p className="text-destructive text-sm">{waitingText("loadError")}</p>
			) : seen.length === 0 ? (
				<div className="bg-card flex flex-col items-center gap-2 rounded-xl border px-6 py-16 text-center">
					<IconUserCheck className="text-muted-foreground size-6" />
					<p className="font-medium">{isToday ? t("empty") : t("emptyOn", { date: fmt.date(`${day}T12:00:00`) })}</p>
					{isToday && <p className="text-muted-foreground max-w-sm text-sm">{t("emptyHint")}</p>}
				</div>
			) : (
				<SeenTable seen={seen} doctor={doctor} onDetail={setDetail} />
			)}

			<VisitSheet appointmentId={detail} onOpenChange={(open) => !open && setDetail(null)} />
		</div>
	);
}

function SeenTable({
	seen,
	doctor,
	onDetail,
}: {
	seen: Appointment[];
	doctor: boolean;
	onDetail: (id: string) => void;
}) {
	const patientHref = usePatientHref();
	const t = useTranslations("agenda.seen");
	const common = useTranslations("common");
	const fmt = useFormat();
	// The day's money: billed (acts saved), taken, and still owed.
	const billed = seen.reduce((sum, a) => sum + (a.charge?.total ?? 0), 0);
	const collected = seen.reduce((sum, a) => sum + Math.min(a.charge?.paid ?? 0, a.charge?.total ?? 0), 0);
	const rest = seen.reduce((sum, a) => sum + (dueOf(a) ?? 0), 0);

	return (
		<div className="bg-card overflow-hidden rounded-xl border">
			<Table data-table="seen-today">
				<TableHeader>
					<TableRow>
						<TableHead data-col="finishedAt" className="w-16">{t("finishedAt")}</TableHead>
						<TableHead>{t("patient")}</TableHead>
						<TableHead data-col="source" className="hidden lg:table-cell">{t("source")}</TableHead>
						<TableHead data-col="reason" className="hidden xl:table-cell">{t("reason")}</TableHead>
						<TableHead data-col="duration" className="hidden md:table-cell">{t("duration")}</TableHead>
						<TableHead data-col="payment">{t("payment")}</TableHead>
						<TableHead data-col="rest" className="text-end">{t("rest")}</TableHead>
						<TableHead data-col="mutuelle">{t("mutuelle")}</TableHead>
						<TableHead className="w-0 text-end">
							<span className="sr-only">{t("actions")}</span>
							<TableColumns
								table="seen-today"
								compact
								columns={[
									{ id: "finishedAt", label: t("finishedAt") },
									{ id: "source", label: t("source") },
									{ id: "reason", label: t("reason") },
									{ id: "duration", label: t("duration") },
									{ id: "payment", label: t("payment") },
									{ id: "rest", label: t("rest") },
									{ id: "mutuelle", label: t("mutuelle") },
								]}
							/>
						</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{seen.map((a) => {
						const due = dueOf(a);
						const paid = settled(a);
						const length =
							a.consultationStartedAt && a.completedAt
								? Math.max(1, differenceInMinutes(new Date(a.completedAt), new Date(a.consultationStartedAt)))
								: null;
						const minutes = length !== null && length <= MAX_VISIT_MINUTES ? length : null;
						return (
							<TableRow key={a.id}>
								<TableCell data-col="finishedAt" className="font-medium tabular-nums">{a.completedAt ? fmt.clock(a.completedAt) : <EmptyValue kind="notRecorded" />}</TableCell>
								<TableCell>
									<Link href={patientHref(a.patient.id)} className="font-medium hover:underline">
										{fullName(a.patient)}
									</Link>
									<p className="text-muted-foreground font-mono text-xs">{formatFileNumber(a.patient.fileNumber)}</p>
								</TableCell>
								<TableCell data-col="source" className="text-muted-foreground hidden max-w-48 truncate lg:table-cell">
									{a.patient.source ? sourceLabel(a.patient.source, common) : <EmptyValue kind="notProvidedFem" />}
								</TableCell>
								<TableCell data-col="reason" className="text-muted-foreground hidden max-w-48 xl:table-cell">
									<span className="flex items-center gap-1.5 truncate">
										{a.reasonShort && <Abbreviation>{a.reasonShort}</Abbreviation>}
										<span className="truncate">{a.reason ?? <EmptyValue kind="noReason" />}</span>
									</span>
								</TableCell>
								<TableCell data-col="duration" className="text-muted-foreground hidden tabular-nums md:table-cell">
									{minutes === null ? <EmptyValue kind="notRecorded" /> : fmt.duration(minutes)}
								</TableCell>
								{/* What was paid (Reste, beside, says what is left). */}
								<TableCell data-col="payment">
									{a.charge === null ? (
										<EmptyValue kind="notBilled" />
									) : (
										<span
											className={cn(
												"rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums",
												paid
													? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
													: a.charge.paid > 0
														? "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
														: "bg-destructive/10 text-destructive",
											)}
										>
											{paid
												? t("paidAmount", { amount: fmt.mad(a.charge.total) })
												: a.charge.paid > 0
													? t("partialAmount", { amount: fmt.mad(a.charge.paid) })
													: t("unpaid")}
										</span>
									)}
								</TableCell>
								<TableCell data-col="rest" className="text-end whitespace-nowrap tabular-nums">
									{due === null ? (
										<EmptyValue kind="notBilled" />
									) : (
										<span className={cn(due > 0 ? "font-medium text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
											{fmt.mad(due)}
										</span>
									)}
								</TableCell>
								<TableCell data-col="mutuelle">
									{/* Answered at checkout (switched in the visit's Détail): said as text here. */}
									{a.charge ? (
										<span className="flex flex-wrap items-center gap-1.5">
											<span
												className={cn(
													"rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap",
													a.charge.mutuelle ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
												)}
											>
												{a.charge.mutuelle ? t("mutuelleYes") : t("mutuelleNo")}
											</span>
											{/* With Oui, which cover it goes through (from the patient's file). */}
											{a.charge.mutuelle && a.patient.coverage !== "none" && (
												<span className="bg-muted text-foreground rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap">
													{common(`coverage.${a.patient.coverage}`)}
												</span>
											)}
										</span>
									) : (
										<EmptyValue kind="notProvided" />
									)}
								</TableCell>
								<TableCell>
									<div className="flex items-center justify-end gap-1.5">
										{doctor && (
											<Button asChild size="sm" variant="outline" title={t("openFile")}>
												<Link href={dossierHref(a.patient.id, a.id)}>
													<IconFolderOpen /> {t("file")}
												</Link>
											</Button>
										)}
										<Button size="sm" variant={paid ? "outline" : "default"} onClick={() => onDetail(a.id)}>
											<IconReceiptText /> {t("account")}
										</Button>
									</div>
								</TableCell>
							</TableRow>
						);
					})}
				</TableBody>
			</Table>
			<div className="bg-muted/40 flex flex-wrap items-center justify-end gap-x-8 gap-y-2 border-t px-4 py-3 text-sm">
				<div className="flex items-baseline gap-2">
					<span className="text-muted-foreground">{t("totals.billed")}</span>
					<span className="font-medium tabular-nums">{fmt.mad(billed)}</span>
				</div>
				<div className="flex items-baseline gap-2">
					<span className="text-muted-foreground">{t("totals.collected")}</span>
					<span className="font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">{fmt.mad(collected)}</span>
				</div>
				<div className="flex items-baseline gap-2">
					<span className="text-muted-foreground">{t("totals.rest")}</span>
					<span className={cn("font-semibold tabular-nums", rest > 0 ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
						{fmt.mad(rest)}
					</span>
				</div>
			</div>
		</div>
	);
}
