"use client";

import { ActBadge } from "@/components/act-badge";
import { openQuickBooking, QuickBookingTrigger } from "@/components/quick-booking";
import Link from "next/link";
import { differenceInCalendarDays, differenceInMinutes } from "date-fns";
import { useTranslations } from "next-intl";
import {
	IconArchive,
	IconTrash,
	IconCalendarAdd,
	IconCalendarClock,
	IconCall,
	IconContact,
	IconEdit,
	IconHistory,
	IconIdCard,
	IconLocation,
	IconMail,
	IconMore,
	IconNote,
	IconRestore,
	IconShieldCheck,
	IconStethoscope,
} from "@/components/icons";
import { EmptyValue } from "@/components/empty-value";
import { NoShowBadge } from "@/components/no-show-badge";
import { useState } from "react";
import { AppointmentStatusBadge } from "@/components/appointment-status-badge";
import { Badge } from "@/components/ui/badge";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Appointment } from "@/lib/appointments";
import { initials } from "@/lib/format";
import { ageOf, dossierHref, formatFileNumber, formatPhone, fullName, type PatientFile, sourceLabel, coverageLabel } from "@/lib/patients";
import { htmlToText } from "@/lib/rich-text";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { ArchiveDialog, PurgeDialog } from "./archive-button";
import { useCurrentUser } from "@/components/current-user";
import { DocumentsTab } from "./documents-tab";
import { CertificatesTab, PrescriptionsTab } from "./medical-history-tabs";
import { PatientBalance, PatientPayments } from "./patient-payments";
import { VitalsTab } from "./vitals-tab";
import { BilanPanel } from "../../appointments/_components/vitals-sheet";
import { BilanTab } from "@/app/(dossier)/dossier/[patientId]/_components/bilan-tab";
import { GlycemiaGrid } from "@/components/glycemia-grid";

/** Upcoming vs past appointments (outside render: React Compiler purity). */
const now = () => Date.now();
const ACTIVE = new Set(["scheduled", "confirmed", "arrived", "in_consultation"]);

const dayLabel = (format: ReturnType<typeof useFormat>, iso: string) =>
	format.date(iso, { weekday: "long", day: "numeric", month: "long", year: undefined });

/** Header of the file: identity at a glance, one-click contact, main actions. */
export function PatientHeader({
	patient,
	medical,
	withinDossier,
	onEdit,
	onArchive,
	onPurge,
}: {
	patient: PatientFile;
	/** A doctor: the medical dossier is one click away. */
	medical?: boolean;
	/** Opened over the dossier: no link takes the doctor away from it. */
	withinDossier?: boolean;
	onEdit: () => void;
	onArchive: () => void;
	/** The responsible doctor only: permanent deletion. */
	onPurge?: () => void;
}) {
	const age = ageOf(patient.birthDate);
	const archived = patient.archivedAt !== null;
	const t = useTranslations("patients.details");
	const common = useTranslations("common");

	return (
		<div className="grid gap-4 border-b p-5 pe-12">
			<div className="flex items-start gap-3.5">
				<span
					className={cn(
						"flex size-12 shrink-0 items-center justify-center rounded-full text-base font-semibold",
						archived ? "bg-muted text-muted-foreground" : "bg-brand text-white",
					)}
				>
					{initials(`${patient.firstName} ${patient.lastName}`)}
				</span>
				<div className="grid min-w-0 gap-1">
					<SheetTitle className="flex flex-wrap items-center gap-2 text-xl leading-tight font-semibold">
						<span className="truncate">{fullName(patient)}</span>
						<NoShowBadge count={patient.noShows} />
						{archived && <Badge variant="secondary">{t("archived")}</Badge>}
					</SheetTitle>
					<SheetDescription className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
						<span className="font-mono text-xs tabular-nums">{formatFileNumber(patient.fileNumber)}</span>
						<span aria-hidden>·</span>
						<span>
							{common(`sex.${patient.sex}`)}
							{age !== null && `, ${common("age", { age })}`}
						</span>
						{patient.coverage !== "none" && (
							<>
								<span aria-hidden>·</span>
								<span>{coverageLabel(patient.coverage, common)}</span>
							</>
						)}
					</SheetDescription>
				</div>
			</div>

			{(patient.phone || patient.email) && (
				<div className="flex flex-wrap gap-2">
					{patient.phone && (
						<a
							href={`tel:${patient.phone}`}
							className="hover:bg-muted inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm tabular-nums transition-colors"
						>
							<IconCall className="text-muted-foreground size-3.5" />
							{formatPhone(patient.phone)}
						</a>
					)}
					{patient.email && (
						<a
							href={`mailto:${patient.email}`}
							className="hover:bg-muted inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border px-3 text-sm transition-colors"
						>
							<IconMail className="text-muted-foreground size-3.5 shrink-0" />
							<span className="truncate">{patient.email}</span>
						</a>
					)}
				</div>
			)}

			<div className="flex items-center gap-2">
				{archived ? (
					<>
						<Button variant="outline" size="sm" onClick={onArchive}>
							<IconRestore /> {t("restore")}
						</Button>
						{onPurge && (
							<DropdownMenu>
								<DropdownMenuTrigger asChild>
									<Button variant="ghost" size="icon-sm" aria-label={t("moreActions")} className="ms-auto">
										<IconMore />
									</Button>
								</DropdownMenuTrigger>
								<DropdownMenuContent align="end" className="min-w-52">
									<DropdownMenuItem variant="destructive" onSelect={onPurge}>
										<IconTrash /> {t("purge")}
									</DropdownMenuItem>
								</DropdownMenuContent>
							</DropdownMenu>
						)}
					</>
				) : (
					<>
						{!withinDossier && (
							<QuickBookingTrigger size="sm" patient={{ id: patient.id, firstName: patient.firstName, lastName: patient.lastName, fileNumber: patient.fileNumber, noShows: patient.noShows }}>
								<IconCalendarAdd /> {t("book")}
							</QuickBookingTrigger>
						)}
						{medical && !withinDossier && (
							<Button asChild variant="outline" size="sm">
								<Link href={dossierHref(patient.id)}>
									<IconStethoscope /> {t("dossier")}
								</Link>
							</Button>
						)}
						<Button variant="outline" size="sm" onClick={onEdit}>
							<IconEdit /> {t("edit")}
						</Button>
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button variant="ghost" size="icon-sm" aria-label={t("moreActions")} className="ms-auto">
									<IconMore />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end" className="min-w-64">
								<DropdownMenuItem onSelect={onArchive}>
									<IconArchive /> {t("archive")}
								</DropdownMenuItem>
								{onPurge && (
									<>
										<DropdownMenuSeparator />
										<DropdownMenuItem variant="destructive" onSelect={onPurge}>
											<IconTrash /> {t("purge")}
										</DropdownMenuItem>
									</>
								)}
							</DropdownMenuContent>
						</DropdownMenu>
					</>
				)}
			</div>
		</div>
	);
}

/** A block of the overview in the two-layer card: icon and title in the grey frame, the content on the white sheet. */
function OverviewPanel({
	icon: Icon,
	title,
	children,
}: {
	icon: React.ComponentType<{ className?: string }>;
	title: string;
	children: React.ReactNode;
}) {
	return (
		<section className={FRAME}>
			<header className={FRAME_HEADER}>
				<h3 className="flex items-center gap-2 text-sm font-medium">
					<Icon className="text-muted-foreground size-4" />
					{title}
				</h3>
			</header>
			<div className={cn(SHEET, "p-4")}>{children}</div>
		</section>
	);
}

/** One block of the overview; empty ones invite to complete the file. */
function InfoCard({
	icon: Icon,
	title,
	rows,
	onComplete,
}: {
	icon: React.ComponentType<{ className?: string }>;
	title: string;
	rows: [string, React.ReactNode][];
	onComplete?: () => void;
}) {
	const filled = rows.filter(([, v]) => v);
	const t = useTranslations("patients.details");
	return (
		<OverviewPanel icon={Icon} title={title}>
			{filled.length === 0 ? (
				<p className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
					<EmptyValue />
					{onComplete && (
						<>
							<button type="button" onClick={onComplete} className="text-primary font-medium hover:underline">
								{t("complete")}
							</button>
						</>
					)}
				</p>
			) : (
				<dl className="grid gap-2.5">
					{filled.map(([label, value]) => (
						<div key={label} className="grid min-w-0 gap-0.5">
							<dt className="text-muted-foreground text-xs">{label}</dt>
							<dd className="truncate text-sm">{value}</dd>
						</div>
					))}
				</dl>
			)}
		</OverviewPanel>
	);
}

function DateTile({ iso, muted }: { iso: string; muted?: boolean }) {
	const format = useFormat();
	return (
		<span
			className={cn(
				"flex size-11 shrink-0 flex-col items-center justify-center rounded-xl border leading-none",
				muted ? "bg-muted/50 text-muted-foreground" : "bg-background",
			)}
		>
			<span className="text-[10px] uppercase">{format.date(iso, { month: "short", day: undefined, year: undefined }).replace(".", "")}</span>
			<span className="text-base font-semibold tabular-nums">{format.date(iso, { day: "numeric", month: undefined, year: undefined })}</span>
		</span>
	);
}

/** The time between two visits, in the unit a doctor says it: days, weeks, months, years (from 1 day). */
function gapLabel(t: ReturnType<typeof useTranslations<"patients.details">>, days: number) {
	if (days < 14) return t("gap.days", { count: days });
	if (days < 60) return t("gap.weeks", { count: Math.round(days / 7) });
	if (days < 730) return t("gap.months", { count: Math.round(days / 30.44) });
	return t("gap.years", { count: Math.floor(days / 365.25) });
}

/** Visits that took place (Terminé), the latest first. */
const doneVisits = (list: Appointment[]) =>
	list.filter((a) => a.status === "completed").sort((a, b) => b.startsAt.localeCompare(a.startsAt));

function AppointmentRow({ a, muted, ago }: { a: Appointment; muted?: boolean; ago?: number }) {
	const t = useTranslations("patients.details");
	const format = useFormat();
	return (
		<li className="flex items-center gap-3 py-2.5">
			<DateTile iso={a.startsAt} muted={muted} />
			<div className="min-w-0 flex-1">
				<p className="truncate text-sm font-medium first-letter:uppercase">
					{dayLabel(format, a.startsAt)} · {format.clock(a.startsAt)}
				</p>
				<p className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs">
					<span className="truncate">{a.practitioner.name}</span>
					{a.reason && <ActBadge name={a.reason} short={a.reasonShort} color={a.reasonColor} />}
					<span className="shrink-0">· {t("minutes", { count: differenceInMinutes(new Date(a.endsAt), new Date(a.startsAt)) })}</span>
				</p>
			</div>
			{ago !== undefined && (
				<span className="text-muted-foreground bg-muted hidden shrink-0 rounded-md px-1.5 py-0.5 text-xs whitespace-nowrap sm:inline">
					{ago < 1 ? t("gap.today") : t("gap.ago", { gap: gapLabel(t, ago) })}
				</span>
			)}
			<AppointmentStatusBadge status={a.status} />
		</li>
	);
}

/**
 * The patient's file in the sheet: an overview (the next visit, the administrative blocks), the appointments,
 * and the antécédents for doctors.
 */
export function PatientDetails({
	patient,
	appointments,
	medical,
	withinDossier,
	onEdit,
	onChanged,
	onDeleted,
}: {
	patient: PatientFile;
	appointments: Appointment[] | undefined;
	medical: boolean;
	/** Opened over the dossier: no link takes the doctor away from it. */
	withinDossier?: boolean;
	onEdit: () => void;
	onChanged: () => void;
	/** After a permanent deletion: away from the file. */
	onDeleted: () => void;
}) {
	const [archiving, setArchiving] = useState(false);
	const [purging, setPurging] = useState(false);
	const owner = useCurrentUser().role === "owner";
	const t = useTranslations("patients.details");
	const common = useTranslations("common");
	const archive = useTranslations("patients.archive");
	const format = useFormat();
	const at = now();
	const list = appointments ?? [];
	const upcoming = list
		.filter((a) => ACTIVE.has(a.status) && new Date(a.endsAt).getTime() >= at)
		.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
	const past = list.filter((a) => !upcoming.includes(a)).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
	// Each visit that took place: how long ago it was, counted to today.
	const done = doneVisits(list);
	const daysAgo = new Map(done.map((a) => [a.id, differenceInCalendarDays(at, new Date(a.startsAt))]));
	const lastVisit = done[0];
	const next = upcoming[0];
	const archived = patient.archivedAt !== null;
	const complete = archived ? undefined : onEdit;

	return (
		<>
			<PatientHeader
				patient={patient}
				medical={medical}
				withinDossier={withinDossier}
				onEdit={onEdit}
				onArchive={() => setArchiving(true)}
				onPurge={owner ? () => setPurging(true) : undefined}
			/>
			{owner && (
				<PurgeDialog
					open={purging}
					onOpenChange={setPurging}
					patientId={patient.id}
					name={fullName(patient)}
					onDone={onDeleted}
				/>
			)}
			<ArchiveDialog
				open={archiving}
				onOpenChange={setArchiving}
				patientId={patient.id}
				archived={archived}
				name={fullName(patient)}
				onDone={onChanged}
			/>

			<Tabs defaultValue="overview" className="min-h-0 flex-1 gap-0">
				<div className="no-scrollbar overflow-x-auto border-b px-5 py-2">
					<TabsList className="w-full min-w-max">
						<TabsTrigger value="overview">
							{t("tabs.overview")}
						</TabsTrigger>
						<TabsTrigger value="appointments">
							{t("tabs.appointments")}
							{list.length > 0 && (
								<span className="bg-muted text-muted-foreground rounded-full px-1.5 text-[11px] tabular-nums">
									{list.length}
								</span>
							)}
						</TabsTrigger>
						<TabsTrigger value="payments">
							{t("tabs.payments")}
						</TabsTrigger>
						<TabsTrigger value="vitals">{t("tabs.vitals")}</TabsTrigger>
						{!archived && <TabsTrigger value="bilan">{t("tabs.bilan")}</TabsTrigger>}
						{!archived && <TabsTrigger value="glycemia">{t("tabs.glycemia")}</TabsTrigger>}
						<TabsTrigger value="documents">{t("tabs.documents")}</TabsTrigger>
						{medical && <TabsTrigger value="prescriptions">{t("tabs.prescriptions")}</TabsTrigger>}
						{medical && <TabsTrigger value="certificates">{t("tabs.certificates")}</TabsTrigger>}
					</TabsList>
				</div>

				<TabsContent value="overview" className="min-h-0 overflow-y-auto px-5 pb-0 pt-3">
					<div className="grid gap-3">
						{archived && (
							<div className="bg-muted/60 grid gap-0.5 rounded-xl px-4 py-3 text-sm">
								<p>{t("archivedOn", { date: format.date(patient.archivedAt!) })}</p>
								{patient.archiveReason && (
									<p className="text-muted-foreground break-words">{archive("archivedBecause", { reason: patient.archiveReason })}</p>
								)}
							</div>
						)}

						<PatientBalance patientId={patient.id} />

						<OverviewPanel icon={IconCalendarClock} title={t("nextAppointment")}>
							{next ? (
								<div className="flex items-center gap-3">
									<DateTile iso={next.startsAt} />
									<div className="min-w-0 flex-1">
										<p className="truncate font-medium first-letter:uppercase">
											{t("nextAt", { day: dayLabel(format, next.startsAt), time: format.clock(next.startsAt) })}
										</p>
										<p className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-sm">
											<span className="truncate">{next.practitioner.name}</span>
											{next.reason && <ActBadge name={next.reason} short={next.reasonShort} color={next.reasonColor} />}
										</p>
									</div>
									<AppointmentStatusBadge status={next.status} />
								</div>
							) : (
								<p className="text-muted-foreground text-sm">
									{t("noAppointment")}
									{!archived && !withinDossier && (
										<>
											{" · "}
											<button
												type="button"
												onClick={() => openQuickBooking({ id: patient.id, firstName: patient.firstName, lastName: patient.lastName, fileNumber: patient.fileNumber, noShows: patient.noShows })}
												className="text-primary font-medium hover:underline"
											>
												{t("planOne")}
											</button>
										</>
									)}
								</p>
							)}
						</OverviewPanel>

						<div className="grid gap-3 sm:grid-cols-2">
							<InfoCard
								icon={IconIdCard}
								title={t("identity")}
								onComplete={complete}
								rows={[
									[t("birthDate"), patient.birthDate && format.date(patient.birthDate)],
									[t("cin"), patient.cin && <span className="font-mono">{patient.cin}</span>],
									[t("source"), patient.source && sourceLabel(patient.source, common)],
								]}
							/>
							<InfoCard
								icon={IconLocation}
								title={t("address")}
								onComplete={complete}
								rows={[
									[t("address"), patient.address],
									[t("city"), patient.city],
								]}
							/>
							<InfoCard
								icon={IconShieldCheck}
								title={t("coverage")}
								onComplete={complete}
								rows={[
									[t("scheme"), patient.coverage !== "none" && coverageLabel(patient.coverage, common)],
									[t("insurer"), patient.insurer],
									[t("registration"), patient.coverageNumber],
								]}
							/>
							<InfoCard
								icon={IconContact}
								title={t("emergency")}
								onComplete={complete}
								rows={[
									[t("nameAndLink"), patient.emergencyContactName],
									[
										t("phone"),
										patient.emergencyContactPhone && (
											<a href={`tel:${patient.emergencyContactPhone}`} className="tabular-nums hover:underline">
												{formatPhone(patient.emergencyContactPhone)}
											</a>
										),
									],
								]}
							/>
						</div>

						{/* The patient's one note: the doctors' permanent note (edited in the dossier). */}
						{patient.medicalProfile?.permanentNote && (
							<OverviewPanel icon={IconNote} title={t("note")}>
								<p className="text-sm whitespace-pre-line">{htmlToText(patient.medicalProfile.permanentNote)}</p>
							</OverviewPanel>
						)}

						<p className="text-muted-foreground pt-1 text-xs">
							{t("createdOn", { date: format.date(patient.createdAt) })}
							{patient.updatedAt !== patient.createdAt && ` · ${t("updatedOn", { date: format.date(patient.updatedAt) })}`}
						</p>
					</div>
				</TabsContent>

				<TabsContent value="appointments" className="min-h-0 overflow-y-auto p-5">
					{list.length === 0 ? (
						<div className="flex flex-col items-center gap-3 py-12 text-center">
							<IconCalendarClock className="text-muted-foreground size-6" />
							<p className="text-muted-foreground text-sm">{t("noAppointments")}</p>
							{!archived && !withinDossier && (
								<QuickBookingTrigger size="sm" variant="outline" patient={{ id: patient.id, firstName: patient.firstName, lastName: patient.lastName, fileNumber: patient.fileNumber, noShows: patient.noShows }}>
									<IconCalendarAdd /> {t("book")}
								</QuickBookingTrigger>
							)}
						</div>
					) : (
						<div className="grid gap-3">
							{upcoming.length > 0 && (
								<section className={FRAME}>
									<header className={FRAME_HEADER}>
										<h3 className="flex items-center gap-2 text-sm font-medium">
											<IconCalendarClock className="text-muted-foreground size-4" />
											{t("upcoming", { count: upcoming.length })}
										</h3>
									</header>
									<ul className={cn(SHEET, "divide-y px-4")}>
										{upcoming.map((a) => (
											<AppointmentRow key={a.id} a={a} />
										))}
									</ul>
								</section>
							)}
							{past.length > 0 && (
								<section className={FRAME}>
									<header className={FRAME_HEADER}>
										<h3 className="flex items-center gap-2 text-sm font-medium">
											<IconHistory className="text-muted-foreground size-4" />
											{t("history", { count: past.length })}
										</h3>
										{lastVisit && (
											<span className="text-muted-foreground text-xs">
												{differenceInCalendarDays(at, new Date(lastVisit.startsAt)) < 1
													? t("gap.lastVisitToday")
													: t("gap.lastVisit", { gap: gapLabel(t, differenceInCalendarDays(at, new Date(lastVisit.startsAt))) })}
											</span>
										)}
									</header>
									<ul className={cn(SHEET, "divide-y px-4")}>
										{past.map((a) => (
											<AppointmentRow key={a.id} a={a} muted ago={daysAgo.get(a.id)} />
										))}
									</ul>
								</section>
							)}
						</div>
					)}
				</TabsContent>

				<TabsContent value="payments" className="min-h-0 overflow-y-auto p-5">
					<PatientPayments patientId={patient.id} />
				</TabsContent>

				<TabsContent value="vitals" className="min-h-0 overflow-y-auto p-5">
					<VitalsTab patientId={patient.id} />
				</TabsContent>

				{/* As in Salle d'attente: the desk adds what the patient brought, outside a visit. */}
				{!archived && (
					<>
						<TabsContent value="bilan" className="min-h-0 overflow-y-auto p-5">
							{/* A doctor reads the whole bilan (table and charts), as in the dossier; the desk only adds. */}
							{medical ? (
								<BilanTab patientId={patient.id} appointmentId={null} />
							) : (
								<BilanPanel patientId={patient.id} appointmentId={null} />
							)}
						</TabsContent>
						<TabsContent value="glycemia" className="min-h-0 overflow-y-auto p-5">
							<GlycemiaGrid patientId={patient.id} appointmentId={null} />
						</TabsContent>
					</>
				)}

				<TabsContent value="documents" className="min-h-0 overflow-y-auto p-5">
					<DocumentsTab patientId={patient.id} archived={archived} />
				</TabsContent>

				{medical && (
					<>
						<TabsContent value="prescriptions" className="min-h-0 overflow-y-auto p-5">
							<PrescriptionsTab patientId={patient.id} />
						</TabsContent>
						<TabsContent value="certificates" className="min-h-0 overflow-y-auto p-5">
							<CertificatesTab patientId={patient.id} />
						</TabsContent>
					</>
				)}
			</Tabs>
		</>
	);
}

