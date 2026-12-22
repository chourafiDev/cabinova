"use client";

import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { IconCalendarCheck, IconClose, IconReceipt, IconSearch, IconWallet } from "@/components/icons";
import { KpiCard } from "../../_components/kpi-card";
import { TableColumns } from "@/components/table-columns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api-client";
import { formatFileNumber, fullName } from "@/lib/patients";
import type { Desk } from "@/lib/payments";
import { useFormat } from "@/lib/use-format";
import { CheckoutDialog } from "./checkout-dialog";
import { can } from "@/lib/permissions";
import { useCurrentUser } from "@/components/current-user";
import { CabinovaMascot } from "@/components/cabinova-mascot";

/** Whole days since the visit (outside render: React Compiler purity). */
const daysLate = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));

/** How late: any, or more than a week / a month / three months. */
const AGES = { all: 0, week: 7, month: 30, quarter: 90 } as const;
type Age = keyof typeof AGES;
type State = "all" | "partial" | "none";
/** Accents and case don't matter: "benabbou" finds "Benabbou". */
const fold = (v: string) => v.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Caisse en retard: visits of earlier days that still owe something, and today's
 * finished (Patients vus) or partly paid ones (the
 * desk's `unpaid`, latest first, at most 500), filtered here, to collect when the patient
 * comes back. Collecting goes into today's cash, so not once it is closed.
 */
export function LatePayments() {
	const mayCollect = can(useCurrentUser(), "collect");
	const desk = useQuery({ queryKey: ["desk"], queryFn: () => api<Desk>("/cashier/today") });
	const [checkout, setCheckout] = useState<string | null>(null);
	const [query, setQuery] = useState("");
	const [age, setAge] = useState<Age>("all");
	const [state, setState] = useState<State>("all");
	const [doctor, setDoctor] = useState("all");
	const t = useTranslations("payments.late");
	const desk_t = useTranslations("payments.desk");
	const format = useFormat();
	const { mad } = format;

	if (!desk.data) {
		return (
			<div className="grid gap-4">
				<Skeleton className="h-24" />
				<Skeleton className="h-64" />
				{desk.error && <p className="text-destructive text-sm">{desk.error.message}</p>}
			</div>
		);
	}
	const { unpaid, closed } = desk.data;
	const doctors = [...new Set(unpaid.map((v) => v.practitioner))].sort();
	const q = fold(query.trim());
	const rows = unpaid.filter(
		(v) =>
			(!q ||
				fold(`${v.patient.firstName} ${v.patient.lastName} ${v.patient.lastName} ${v.patient.firstName}`).includes(q) ||
				String(v.patient.fileNumber).includes(q.replace(/^0+/, ""))) &&
			(age === "all" || daysLate(v.startsAt) > AGES[age]) &&
			(state === "all" || (state === "partial" ? v.paid > 0 : v.paid === 0)) &&
			(doctor === "all" || v.practitioner === doctor),
	);
	const filtered = query.trim() !== "" || age !== "all" || state !== "all" || doctor !== "all";
	const owed = rows.reduce((sum, v) => sum + v.balance, 0);
	// The cards follow the filters, like the table.
	const period = filtered ? t("kpi.filtered") : t("kpi.now");

	return (
		<div className="grid gap-4">
			{unpaid.length > 0 && (
				<div className="grid gap-4 sm:grid-cols-2">
					<KpiCard
						icon={IconWallet}
						tone={4}
						title={t("kpi.owed")}
						value={mad(owed)}
						valueClassName={owed > 0 ? "text-destructive" : undefined}
						period={period}
						hint={t("kpi.owedHint")}
					/>
					<KpiCard icon={IconCalendarCheck} tone={1} title={t("kpi.visits")} value={rows.length} period={period} hint={t("kpi.visitsHint")} />
				</div>
			)}
			<section className={FRAME}>
				<div className={FRAME_HEADER}>
					<div>
						<h2 className="text-sm font-medium">{t("title")}</h2>
						<p className="text-muted-foreground text-xs">
							{closed ? t("closedHint") : t("summary", { count: rows.length, amount: mad(owed) })}
						</p>
					</div>
					{unpaid.length > 0 && (
						<TableColumns
							table="late-payments"
							columns={[
								{ id: "doctor", label: desk_t("doctor") },
								{ id: "total", label: t("total") },
								{ id: "paid", label: t("paid") },
							]}
						/>
					)}
				</div>
				<div className={SHEET}>
				{unpaid.length > 0 && (
					<div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
						<div className="relative min-w-56 flex-1 sm:max-w-xs">
							<IconSearch className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2" />
							<Input
								value={query}
								onChange={(e) => setQuery(e.target.value)}
								placeholder={t("filters.search")}
								aria-label={t("filters.search")}
								className="h-9 ps-9"
							/>
						</div>
						<Select value={age} onValueChange={(v) => setAge(v as Age)}>
							<SelectTrigger className="h-9 w-auto min-w-40" aria-label={t("filters.age")}>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{(Object.keys(AGES) as Age[]).map((a) => (
									<SelectItem key={a} value={a}>
										{t(`filters.ages.${a}`)}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
						<Select value={state} onValueChange={(v) => setState(v as State)}>
							<SelectTrigger className="h-9 w-auto min-w-40" aria-label={t("filters.state")}>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{(["all", "none", "partial"] as State[]).map((st) => (
									<SelectItem key={st} value={st}>
										{t(`filters.states.${st}`)}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
						{/* One doctor: nothing to choose. */}
						{doctors.length > 1 && (
							<Select value={doctor} onValueChange={setDoctor}>
								<SelectTrigger className="h-9 w-auto min-w-40" aria-label={desk_t("doctor")}>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="all">{t("filters.allDoctors")}</SelectItem>
									{doctors.map((d) => (
										<SelectItem key={d} value={d}>
											{d}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						)}
						{filtered && (
							<Button
								variant="ghost"
								size="sm"
								onClick={() => {
									setQuery("");
									setAge("all");
									setState("all");
									setDoctor("all");
								}}
							>
								<IconClose /> {t("filters.reset")}
							</Button>
						)}
					</div>
				)}
				{unpaid.length === 0 ? (
					<div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
						<CabinovaMascot size={72} />
						<p className="font-medium">{t("none")}</p>
						<p className="text-muted-foreground text-sm">{t("noneHint")}</p>
					</div>
				) : (
					rows.length === 0 ? (
						<p className="text-muted-foreground px-4 py-12 text-center text-sm">{t("filters.noMatch")}</p>
					) : (
					<Table data-table="late-payments">
						<TableHeader>
							<TableRow>
								<TableHead>{t("visitDay")}</TableHead>
								<TableHead>{desk_t("patient")}</TableHead>
								<TableHead data-col="doctor" className="hidden md:table-cell">{desk_t("doctor")}</TableHead>
								<TableHead data-col="total" className="hidden text-end lg:table-cell">{t("total")}</TableHead>
								<TableHead data-col="paid" className="hidden text-end lg:table-cell">{t("paid")}</TableHead>
								<TableHead className="text-end">{t("balance")}</TableHead>
								<TableHead className="w-28" />
							</TableRow>
						</TableHeader>
						<TableBody>
							{rows.map((v) => (
								<TableRow key={v.id}>
									<TableCell className="whitespace-nowrap">
										<div className="first-letter:uppercase">
											{format.date(v.startsAt, { weekday: "short", month: "short" })}
										</div>
										<div className="text-xs text-amber-700 dark:text-amber-300">
											{/* Today's visit, over or partly paid: the rest is put off. */}
											{daysLate(v.startsAt) === 0 ? t("today") : t("daysLate", { count: daysLate(v.startsAt) })}
										</div>
									</TableCell>
									<TableCell>
										<div className="font-medium">
											{fullName(v.patient)}
										</div>
										<div className="text-muted-foreground text-xs tabular-nums">{formatFileNumber(v.patient.fileNumber)}</div>
									</TableCell>
									<TableCell data-col="doctor" className="text-muted-foreground hidden md:table-cell">{v.practitioner}</TableCell>
									<TableCell data-col="total" className="hidden text-end tabular-nums lg:table-cell">{mad(v.total)}</TableCell>
									<TableCell data-col="paid" className="text-muted-foreground hidden text-end tabular-nums lg:table-cell">{mad(v.paid)}</TableCell>
									<TableCell className="text-destructive text-end font-medium tabular-nums">{mad(v.balance)}</TableCell>
									<TableCell className="text-end">
										<Button size="sm" disabled={!!closed || !mayCollect} onClick={() => setCheckout(v.id)}>
											<IconReceipt /> {desk_t("collect")}
										</Button>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
					)
				)}
				</div>
			</section>

			<CheckoutDialog appointmentId={checkout} onOpenChange={(o) => !o && setCheckout(null)} />
		</div>
	);
}
