"use client";

import { differenceInMinutes } from "date-fns";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useCurrentUser } from "@/components/current-user";
import { MotifTags } from "@/components/motif-picker";
import { EmptyValue } from "@/components/empty-value";
import {
	IconClock,
	IconFolderOpen,
	IconHeartPulse,
	IconLogout,
	IconStethoscope,
	IconUndo,
	IconUserAdd,
} from "@/components/icons";
import { NoShowBadge } from "@/components/no-show-badge";
import { TableColumns } from "@/components/table-columns";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import type { Appointment, Practitioner } from "@/lib/appointments";
import {
	ageOf,
	dossierHref,
	formatFileNumber,
	fullName,
	sourceLabel,
} from "@/lib/patients";
import { can } from "@/lib/permissions";
import { useFormat } from "@/lib/use-format";
import { useNow } from "@/lib/use-now";
import { usePatientHref } from "@/lib/use-patient-href";
import { useWaitingActions } from "@/lib/use-waiting-actions";
import { cn } from "@/lib/utils";
import { AppointmentActs } from "./appointment-acts";
import { useWaiting } from "./use-today";
import { VitalsSheet } from "./vitals-sheet";
import { WalkInSheet } from "./walk-in-sheet";

/** Past this, an arrival after the appointment time is late. */
const LATE_AFTER_MINUTES = 5;

/** Minutes after the appointment time the patient arrived, when late (never for a walk-in). */
function lateBy(a: Appointment) {
	if (a.walkIn || !a.arrivedAt) return null;
	const minutes = differenceInMinutes(
		new Date(a.arrivedAt),
		new Date(a.startsAt),
	);
	return minutes > LATE_AFTER_MINUTES ? minutes : null;
}

/** Waiting this long is shown in amber, then red. */
const LONG_WAIT = 20;
const VERY_LONG_WAIT = 45;

/**
 * Today's waiting room. Patients with an appointment arrive from the agenda;
 * one without is added here ("Patient sans RDV"). The doctor takes them by
 * opening their file;
 * the front desk only notes who left unseen, and who came back.
 */
export function WaitingRoom({
	practitioners,
}: {
	practitioners: Practitioner[];
}) {
	const [adding, setAdding] = useState(false);
	const t = useTranslations("agenda.waiting");
	const { waiting, inConsultation, left, isPending, isError } = useWaiting();
	const actions = useWaitingActions();
	const doctor = can(useCurrentUser(), "medical");

	return (
		<div className="grid gap-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<p className="text-muted-foreground text-sm">
					{!isPending && t("count", { count: waiting.length })}
				</p>
				<Button size="sm" onClick={() => setAdding(true)}>
					<IconUserAdd /> {t("walkIn")}
				</Button>
			</div>

			{inConsultation.length > 0 && (
				<InConsultation visits={inConsultation} doctor={doctor} />
			)}

			{isPending ? (
				<div className="bg-card grid gap-2 rounded-xl border p-4">
					{[0, 1, 2].map((i) => (
						<Skeleton key={i} className="h-10 w-full" />
					))}
				</div>
			) : isError ? (
				<p className="text-destructive text-sm">{t("loadError")}</p>
			) : waiting.length === 0 ? (
				<div className="bg-card flex flex-col items-center gap-2 rounded-xl border px-6 py-16 text-center">
					<IconClock className="text-muted-foreground size-6" />
					<p className="font-medium">{t("empty")}</p>
					<p className="text-muted-foreground max-w-sm text-sm">
						{t("emptyHint")}
					</p>
				</div>
			) : (
				<WaitingTable waiting={waiting} doctor={doctor} actions={actions} />
			)}

			{left.length > 0 && <LeftToday visits={left} actions={actions} />}

			<WalkInSheet
				practitioners={practitioners}
				open={adding}
				onOpenChange={setAdding}
			/>
		</div>
	);
}

type Actions = ReturnType<typeof useWaitingActions>;

/**
 * Who is with a doctor now: the room is taken. A doctor gets back into the
 * dossier from here (after closing its tab, say); only the doctor ends the
 * visit, from the dossier ("Terminer la consultation").
 */
function InConsultation({
	visits,
	doctor,
}: {
	visits: Appointment[];
	doctor: boolean;
}) {
	const t = useTranslations("agenda.waiting");
	const now = useNow();
	const fmt = useFormat();
	return (
		<div className="grid gap-2">
			{visits.map((a) => {
				const since = a.consultationStartedAt
					? Math.max(
							0,
							differenceInMinutes(now, new Date(a.consultationStartedAt)),
						)
					: null;
				return (
					<div
						key={a.id}
						className="bg-primary flex flex-wrap items-center gap-3 rounded-xl px-4 py-3"
					>
						<span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white">
							<IconStethoscope className="size-4" />
						</span>
						<div className="min-w-0 flex-1 space-y-1">
							<p className="inline-flex rounded-full bg-white/20 px-2 py-0.5 text-xs text-white/80">
								{t("inConsultation")}
								{since !== null && (
									<span className="ms-1 tabular-nums">
										·{" "}
										{since < 1
											? t("justNow")
											: t("since", { duration: fmt.duration(since) })}
									</span>
								)}
							</p>
							<p className="truncate text-sm font-semibold text-white">
								{fullName(a.patient)}{" "}
								<span className="font-normal text-white/50">
									· {a.practitioner.name}
								</span>
							</p>
						</div>
						{doctor && (
							<Button
								asChild
								size="sm"
								variant="secondary"
								className="bg-background text-foreground hover:bg-background/90"
							>
								<Link href={dossierHref(a.patient.id, a.id)}>
									<IconFolderOpen /> {t("resume")}
								</Link>
							</Button>
						)}
					</div>
				);
			})}
		</div>
	);
}

function WaitingTable({
	waiting,
	doctor,
	actions,
}: {
	waiting: Appointment[];
	doctor: boolean;
	actions: Actions;
}) {
	const patientHref = usePatientHref();
	const now = useNow();
	const t = useTranslations("agenda.waiting");
	const common = useTranslations("common");
	const panel = useTranslations("agenda.panel");
	const vitals = useTranslations("patients.vitals");
	const fmt = useFormat();
	const [vitalsFor, setVitalsFor] = useState<Appointment | null>(null);

	return (
		<div className="bg-card overflow-hidden rounded-xl border">
			<Table data-table="waiting-room">
				<TableHeader>
					<TableRow>
						<TableHead data-col="order" className="w-12">
							{t("order")}
						</TableHead>
						<TableHead>{t("patient")}</TableHead>
						<TableHead data-col="age" className="hidden sm:table-cell">{t("age")}</TableHead>
						<TableHead data-col="appointment">{t("appointment")}</TableHead>
						<TableHead data-col="arrived" className="hidden md:table-cell">
							{t("arrived")}
						</TableHead>
						<TableHead data-col="wait">{t("wait")}</TableHead>
						<TableHead data-col="source" className="hidden 2xl:table-cell">
							{t("source")}
						</TableHead>
						<TableHead data-col="coverage" className="hidden lg:table-cell">
							{t("coverage")}
						</TableHead>
						<TableHead data-col="reason" className="hidden xl:table-cell">
							{t("reason")}
						</TableHead>
						<TableHead data-col="motif" className="hidden lg:table-cell">
							{t("motif")}
						</TableHead>
						<TableHead className="w-0 text-end">
							<span className="sr-only">{t("actions")}</span>
							<TableColumns
								table="waiting-room"
								compact
								columns={[
									{ id: "order", label: t("order") },
									{ id: "age", label: t("age") },
									{ id: "appointment", label: t("appointment") },
									{ id: "arrived", label: t("arrived") },
									{ id: "wait", label: t("wait") },
									{ id: "source", label: t("source") },
									{ id: "coverage", label: t("coverage") },
									{ id: "reason", label: t("reason") },
									{ id: "motif", label: t("motif") },
								]}
							/>
						</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{waiting.map((a, i) => {
						const minutes = a.arrivedAt
							? Math.max(0, differenceInMinutes(now, new Date(a.arrivedAt)))
							: null;
						const busy = actions.busy === a.id;
						return (
							<TableRow key={a.id}>
								<TableCell data-col="order">
									<span className="bg-muted flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums">
										{i + 1}
									</span>
								</TableCell>
								<TableCell className="min-w-36 whitespace-normal">
									<Link
										href={patientHref(a.patient.id)}
										className="font-medium hover:underline"
									>
										{fullName(a.patient)}
									</Link>
									<p className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs">
										{formatFileNumber(a.patient.fileNumber)}
										<NoShowBadge count={a.patient.noShows} />
									</p>
								</TableCell>
								<TableCell data-col="age" className="hidden tabular-nums whitespace-nowrap sm:table-cell">
									{a.patient.birthDate ? common("age", { age: ageOf(a.patient.birthDate) ?? 0 }) : <EmptyValue />}
								</TableCell>
								<TableCell data-col="appointment" className="tabular-nums">
									{a.walkIn ? (
										<span className="rounded-md bg-sky-50 px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-sky-700">
											{t("noAppointment")}
										</span>
									) : (
										fmt.clock(a.startsAt)
									)}
								</TableCell>
								<TableCell
									data-col="arrived"
									className="hidden tabular-nums md:table-cell"
								>
									{a.arrivedAt ? (
										fmt.clock(a.arrivedAt)
									) : (
										<EmptyValue kind="notRecorded" />
									)}
									{lateBy(a) !== null && (
										<span
											className="mt-1 block w-fit rounded-md bg-amber-50 px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-amber-800 dark:bg-amber-950 dark:text-amber-300"
											title={t("lateBy", { minutes: lateBy(a)! })}
										>
											{t("late")}
										</span>
									)}
								</TableCell>
								<TableCell data-col="wait">
									{minutes === null ? (
										<EmptyValue kind="notRecorded" />
									) : (
										<span
											className={cn(
												"rounded-md px-1.5 py-0.5 text-xs font-medium tabular-nums",
												minutes >= VERY_LONG_WAIT
													? "bg-red-50 text-red-700"
													: minutes >= LONG_WAIT
														? "bg-amber-50 text-amber-800"
														: "bg-muted text-muted-foreground",
											)}
										>
											{minutes < 1 ? t("justNow") : fmt.duration(minutes)}
										</span>
									)}
								</TableCell>
								<TableCell
									data-col="source"
									className="text-muted-foreground hidden max-w-40 truncate 2xl:table-cell"
								>
									{a.patient.source ? (
										sourceLabel(a.patient.source, common)
									) : (
										<EmptyValue kind="notProvidedFem" />
									)}
								</TableCell>
								<TableCell data-col="coverage" className="hidden lg:table-cell">
									{a.patient.coverage && a.patient.coverage !== "none" ? (
										<span className="bg-muted rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap">
											{common(`coverage.${a.patient.coverage}`)}
										</span>
									) : (
										<span className="text-muted-foreground/60 italic">
											{t("noCoverage")}
										</span>
									)}
								</TableCell>
								<TableCell
									data-col="reason"
									className="text-muted-foreground hidden max-w-48 whitespace-normal xl:table-cell"
								>
									<AppointmentActs appointment={a} />
								</TableCell>
								{/* Why the patient comes, as typed at booking (the dossier's Motif). */}
								<TableCell
									data-col="motif"
									className="hidden max-w-48 whitespace-normal lg:table-cell"
								>
									{a.motifs.length > 0 || a.motif ? (
										<MotifTags motifs={a.motifs} precision={a.motif} />
									) : (
										<EmptyValue />
									)}
								</TableCell>
								<TableCell>
									<div className="flex items-center justify-end gap-1.5">
										{doctor ? (
											<>
												<Tooltip>
													<TooltipTrigger asChild>
														<Button
															size="icon-sm"
															aria-label={panel("openFile")}
															disabled={busy}
															onClick={() => actions.openFile(a)}
														>
															<IconFolderOpen />
														</Button>
													</TooltipTrigger>
													<TooltipContent>{panel("openFile")}</TooltipContent>
												</Tooltip>
												{/* Constantes, for everyone: the front desk or the nurse takes them while the patient waits. */}
												<Tooltip>
													<TooltipTrigger asChild>
														<Button
															size="icon-sm"
															variant="highlight"
															aria-label={vitals("waitingAction")}
															disabled={busy}
															onClick={() => setVitalsFor(a)}
														>
															<IconHeartPulse />
														</Button>
													</TooltipTrigger>
													<TooltipContent>{vitals("waitingAction")}</TooltipContent>
												</Tooltip>
												<Tooltip>
													<TooltipTrigger asChild>
														<Button
															size="icon-sm"
															variant="destructive"
															aria-label={t("left")}
															disabled={busy}
															onClick={() => actions.left(a)}
														>
															<IconLogout className="rtl:-scale-x-100" />
														</Button>
													</TooltipTrigger>
													<TooltipContent>{t("left")}</TooltipContent>
												</Tooltip>
											</>
										) : (
											<>
												<Tooltip>
													<TooltipTrigger asChild>
														<Button
															size="icon-sm"
															variant="highlight"
															aria-label={vitals("waitingAction")}
															disabled={busy}
															onClick={() => setVitalsFor(a)}
														>
															<IconHeartPulse />
														</Button>
													</TooltipTrigger>
													<TooltipContent>{vitals("waitingAction")}</TooltipContent>
												</Tooltip>
												<Button
													size="sm"
													variant="outline"
													disabled={busy}
													onClick={() => actions.left(a)}
												>
													<IconLogout className="rtl:-scale-x-100" /> {t("left")}
												</Button>
											</>
										)}
									</div>
								</TableCell>
							</TableRow>
						);
					})}
				</TableBody>
			</Table>
			<VitalsSheet
				appointment={vitalsFor}
				onOpenChange={(open) => !open && setVitalsFor(null)}
			/>
		</div>
	);
}

/** Left unseen today: their visit is cancelled, one click puts them back if they return. */
function LeftToday({
	visits,
	actions,
}: {
	visits: Appointment[];
	actions: Actions;
}) {
	const t = useTranslations("agenda.waiting");
	const empty = useTranslations("common.empty");
	const fmt = useFormat();
	return (
		<section className="grid gap-2" aria-label={t("leftTitle")}>
			<h2 className="text-muted-foreground flex items-center gap-1.5 text-sm font-medium">
				<IconLogout className="size-3.5 rtl:-scale-x-100" /> {t("leftTitle")}
			</h2>
			{/* Highlighted: the desk should notice who left unseen. */}
			<ul className="bg-highlight divide-y divide-white/20 rounded-xl text-white">
				{visits.map((a) => (
					<li
						key={a.id}
						className="flex flex-wrap items-center gap-3 px-4 py-2.5"
					>
						<div className="min-w-0 flex-1">
							<p className="truncate text-sm font-semibold">
								{fullName(a.patient)}
							</p>
							<p className="text-xs text-white/85">
								{t("leftAt", {
									time: a.leftAt ? fmt.clock(a.leftAt) : empty("notRecorded"),
								})}{" "}
								·{" "}
								{a.walkIn
									? t("noAppointment")
									: t("appointmentAt", { time: fmt.clock(a.startsAt) })}
							</p>
						</div>
						<Button
							size="sm"
							variant="outline"
							className="bg-background text-foreground border-transparent"
							disabled={actions.busy === a.id}
							onClick={() => actions.back(a)}
						>
							<IconUndo className="rtl:-scale-x-100" /> {t("back")}
						</Button>
					</li>
				))}
			</ul>
		</section>
	);
}
