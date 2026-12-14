"use client";

import { useQuery } from "@tanstack/react-query";
import { usePatientHref } from "@/lib/use-patient-href";
import { format } from "date-fns";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { useState } from "react";
import { Abbreviation } from "@/components/act-picker";
import { AppointmentStatusBadge } from "@/components/appointment-status-badge";
import { DatePicker } from "@/components/date-picker";
import { EmptyValue } from "@/components/empty-value";
import { IconCalendar, IconSearch } from "@/components/icons";
import { TableColumns } from "@/components/table-columns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api-client";
import { APPOINTMENT_STATUSES, type Appointment, type AppointmentStatus, type Practitioner } from "@/lib/appointments";
import { fold } from "@/lib/format";
import { type Act } from "@/lib/payments";
import { formatFileNumber, formatPhone, fullName } from "@/lib/patients";
import { useFormat } from "@/lib/use-format";
import { DayRowActions } from "./day-row-actions";
import { useToday } from "./use-today";

const ALL = "all";
const DEFAULT_STATUS: AppointmentStatus = "confirmed";

/** Name (either order) or file number: "00038", "38", "alaoui ah". */
function matches(a: Appointment, query: string) {
	const q = fold(query.trim());
	if (!q) return true;
	const digits = q.replace(/\D/g, "");
	if (digits && digits === q.replace(/\s/g, "")) return String(a.patient.fileNumber).includes(String(Number(digits)));
	const name = fold(`${a.patient.lastName} ${a.patient.firstName} ${a.patient.lastName}`);
	return q.split(/\s+/).every((word) => name.includes(word));
}

/**
 * État du jour: a day's appointments as a table (the agenda as a list),
 * by start time. Filters: patient (name or file number), status (confirmed
 * by default), act and day (today by default).
 */
export function DayList({ practitioners }: { practitioners: Practitioner[] }) {
	const patientHref = usePatientHref();
	const t = useTranslations("agenda.dayList");
	const statusText = useTranslations("common.appointmentStatus");
	const fmt = useFormat();
	const today = format(new Date(), "yyyy-MM-dd");
	const [day, setDay] = useState(today);
	const [query, setQuery] = useState("");
	const [status, setStatus] = useState<AppointmentStatus | typeof ALL>(DEFAULT_STATUS);
	const [act, setAct] = useState<string>(ALL);
	const isToday = day === today;
	const { data, isPending, isError } = useToday(isToday ? undefined : day);
	const acts = useQuery({ queryKey: ["acts"], queryFn: () => api<Act[]>("/acts") });
	// Modifier: the agenda's form, on that day (Agenda opens it from ?modifier=).
	const [, setAgenda] = useQueryStates({ tab: parseAsString, date: parseAsString, modifier: parseAsString }, { history: "replace" });
	const edit = (a: Appointment) => setAgenda({ tab: "agenda", date: format(new Date(a.startsAt), "yyyy-MM-dd"), modifier: a.id });

	const rows = (data ?? [])
		.filter((a) => status === ALL || a.status === status)
		.filter((a) => act === ALL || (a.reason ?? "").toLowerCase() === act.toLowerCase())
		.filter((a) => matches(a, query))
		.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
	const filtered = query.trim() !== "" || status !== DEFAULT_STATUS || act !== ALL || !isToday;
	const reset = () => {
		setQuery("");
		setStatus(DEFAULT_STATUS);
		setAct(ALL);
		setDay(today);
	};
	const showDoctor = practitioners.length > 1;

	return (
		<div className="grid gap-4">
			<div className="flex flex-wrap items-center gap-2">
				<div className="relative w-full sm:w-64">
					<IconSearch className="text-muted-foreground absolute start-2.5 top-1/2 size-4 -translate-y-1/2" />
					<Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="h-9 ps-8" />
				</div>
				<Select value={status} onValueChange={(v) => setStatus(v as AppointmentStatus | typeof ALL)}>
					<SelectTrigger className="w-auto min-w-40" aria-label={t("status")}>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={ALL}>{t("allStatuses")}</SelectItem>
						{APPOINTMENT_STATUSES.map((s) => (
							<SelectItem key={s} value={s}>
								{statusText(s)}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<Select value={act} onValueChange={setAct}>
					<SelectTrigger className="w-auto min-w-40" aria-label={t("act")}>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={ALL}>{t("allActs")}</SelectItem>
						{(acts.data ?? []).map((a) => (
							<SelectItem key={a.id} value={a.name}>
								{a.name}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<DatePicker value={day} onChange={(v) => setDay(v || today)} className="w-52" />
				{filtered && (
					<Button variant="ghost" size="sm" onClick={reset}>
						{t("reset")}
					</Button>
				)}
			</div>
			<p className="text-muted-foreground text-sm">
				{!isPending && (isToday ? t("count", { count: rows.length }) : t("countOn", { count: rows.length, date: fmt.date(`${day}T12:00:00`) }))}
			</p>

			{isPending ? (
				<div className="bg-card grid gap-2 rounded-xl border p-4">
					{[0, 1, 2].map((i) => (
						<Skeleton key={i} className="h-10 w-full" />
					))}
				</div>
			) : isError ? (
				<p className="text-destructive text-sm">{t("loadError")}</p>
			) : rows.length === 0 ? (
				<div className="bg-card flex flex-col items-center gap-2 rounded-xl border px-6 py-16 text-center">
					<IconCalendar className="text-muted-foreground size-6" />
					<p className="font-medium">{t("empty")}</p>
					{filtered && (
						<Button variant="outline" size="sm" onClick={reset}>
							{t("reset")}
						</Button>
					)}
				</div>
			) : (
				<div className="bg-card overflow-hidden rounded-xl border">
					<Table data-table="day-list">
						<TableHeader>
							<TableRow>
								<TableHead data-col="time" className="w-28">{t("time")}</TableHead>
								<TableHead>{t("patient")}</TableHead>
								<TableHead data-col="phone" className="hidden md:table-cell">{t("phone")}</TableHead>
								{showDoctor && <TableHead data-col="doctor" className="hidden lg:table-cell">{t("doctor")}</TableHead>}
								<TableHead data-col="act" className="hidden sm:table-cell">{t("act")}</TableHead>
								<TableHead data-col="status">{t("status")}</TableHead>
								<TableHead className="w-0 text-end">
									<span className="sr-only">{t("columns")}</span>
									<TableColumns
										table="day-list"
										compact
										columns={[
											{ id: "time", label: t("time") },
											{ id: "phone", label: t("phone") },
											...(showDoctor ? [{ id: "doctor", label: t("doctor") }] : []),
											{ id: "act", label: t("act") },
											{ id: "status", label: t("status") },
										]}
									/>
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{rows.map((a) => (
								<TableRow key={a.id}>
									<TableCell data-col="time" className="font-medium tabular-nums">
										{fmt.clock(a.startsAt)} – {fmt.clock(a.endsAt)}
									</TableCell>
									<TableCell>
										<Link href={patientHref(a.patient.id)} className="font-medium hover:underline">
											{fullName(a.patient)}
										</Link>
										<p className="text-muted-foreground font-mono text-xs">{formatFileNumber(a.patient.fileNumber)}</p>
									</TableCell>
									<TableCell data-col="phone" className="hidden tabular-nums md:table-cell">
										{formatPhone(a.patient.phone) || <EmptyValue />}
									</TableCell>
									{showDoctor && (
										<TableCell data-col="doctor" className="text-muted-foreground hidden lg:table-cell">
											{a.practitioner.name}
										</TableCell>
									)}
									<TableCell data-col="act" className="text-muted-foreground hidden max-w-56 sm:table-cell">
										<span className="flex items-center gap-1.5 truncate">
											{a.reasonShort && <Abbreviation>{a.reasonShort}</Abbreviation>}
											<span className="truncate">{a.reason ?? <EmptyValue kind="noReason" />}</span>
										</span>
									</TableCell>
									<TableCell data-col="status">
										<AppointmentStatusBadge status={a.status} />
									</TableCell>
									<TableCell className="text-end">
										<DayRowActions appointment={a} onEdit={edit} />
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			)}
		</div>
	);
}
