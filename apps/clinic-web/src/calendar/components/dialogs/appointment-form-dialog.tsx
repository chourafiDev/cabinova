"use client";

import { Notice, NoticeAction } from "@/components/notice";
import { UpcomingAppointmentNotice } from "@/components/upcoming-appointment-notice";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
	addMinutes,
	differenceInMinutes,
	format as formatDay,
	parseISO,
} from "date-fns";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { DayAppointments } from "@/calendar/components/dialogs/day-appointments";
import { useCalendar } from "@/calendar/contexts/calendar-context";
import { isWithinWorkingHours } from "@/calendar/helpers";
import type { IEvent } from "@/calendar/interfaces";
import { useFmt } from "@/calendar/locale";
import { ActPicker } from "@/components/act-picker";
import { DatePicker } from "@/components/date-picker";
import { IconClock, IconSpinner, IconWarning } from "@/components/icons";
import { NoShowNote } from "@/components/no-show-badge";
import { PatientPicker, type PickedPatient } from "@/components/patient-picker";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { MotifPicker } from "@/components/motif-picker";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api } from "@/lib/api-client";
import { APPOINTMENTS_KEY, DURATIONS } from "@/lib/appointments";
import type { Act } from "@/lib/payments";
import { useFormat } from "@/lib/use-format";
import { EMPTY_PATIENT } from "@/lib/patients";
import { cn } from "@/lib/utils";
import { PatientForm } from "@/app/(clinic)/patients/_components/patient-form";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const schemaOf = (
	t: (
		key:
			| "choosePatient"
			| "choosePractitioner"
			| "dateRequired"
			| "timeRequired"
			| "chooseReason",
	) => string,
	/** Booking needs an act; an older appointment without one can still be edited. */
	reasonRequired: boolean,
) =>
	z.object({
		patient: z
			.object({
				id: z.string(),
				firstName: z.string(),
				lastName: z.string(),
				fileNumber: z.number(),
			})
			.nullable()
			.refine((p) => Boolean(p), t("choosePatient")),
		practitionerId: z.string().min(1, t("choosePractitioner")),
		date: z.string().min(1, t("dateRequired")),
		time: z.string().regex(/^\d{2}:\d{2}$/, t("timeRequired")),
		duration: z.number().int().positive(),
		reason: z
			.string()
			.trim()
			.max(200)
			.refine((v) => !reasonRequired || v.length > 0, t("chooseReason")),
		notes: z.string().trim().max(2000),
		motifs: z.array(z.string()).max(10),
	});
type Values = z.infer<ReturnType<typeof schemaOf>>;

/**
 * Book (no `event`) or edit an appointment. Mounted by AppointmentDialogsProvider
 * on each opening, from a time slot (`startDate` / `startTime`), the header or
 * the details dialog.
 */
export function AppointmentFormDialog({
	event,
	startDate,
	startTime,
	patient,
	patientLocked = false,
	dayView = false,
	prefill,
	onBooked,
	open,
	onOpenChange: setOpen,
}: {
	event?: IEvent;
	/** A new appointment started from a doctor's Note RDV: its act, comment and doctor. */
	prefill?: { reason?: string; notes?: string; practitionerId?: string };
	/** After a new appointment is saved, with its id. */
	onBooked?: (appointmentId: string) => Promise<unknown> | void;
	patient?: PickedPatient;
	/** Booked from the patient's dossier: the patient is set, no picker. */
	patientLocked?: boolean;
	/** Beside the form, a small calendar and the practitioner's appointments that day (from the dossier). */
	dayView?: boolean;
	startDate?: Date;
	startTime?: { hour: number; minute: number };
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const {
		users,
		selectedDate,
		selectedUserId,
		defaultDuration,
		scheduleFor,
		holidayOn,
		closureOn,
		openingHours,
	} = useCalendar();
	const queryClient = useQueryClient();
	const t = useTranslations("agenda.form");
	const tc = useTranslations("common");
	const kinds = useTranslations("absences.kinds");
	const format = useFormat();
	const fmt = useFmt();
	// The motif is one of the cabinet's acts (Paramètres › Tarifs).
	const acts = useQuery({
		queryKey: ["acts"],
		queryFn: () => api<Act[]>("/acts"),
	});

	const reasonRequired = !event || !!event.reason;
	// Hidden with a single doctor, unless the appointment is someone else's (a former doctor).
	const showPractitioner =
		users.length > 1 || (!!event && event.user.id !== users[0]?.id);

	const defaults = (): Values => {
		if (event) {
			const start = parseISO(event.startDate);
			return {
				patient: event.patient,
				practitionerId: event.user.id,
				date: formatDay(start, "yyyy-MM-dd"),
				time: formatDay(start, "HH:mm"),
				duration: differenceInMinutes(parseISO(event.endDate), start),
				reason: event.reason ?? "",
				notes: event.notes ?? "",
				motifs: event.motifs ?? [],
			};
		}
		const hour = startTime?.hour ?? 9;
		const minute = startTime?.minute ?? 0;
		return {
			patient: patient ?? null,
			practitionerId:
				prefill?.practitionerId && users.some((u) => u.id === prefill.practitionerId)
					? prefill.practitionerId
					: selectedUserId !== "all"
						? selectedUserId
						: (users[0]?.id ?? ""),
			date: formatDay(startDate ?? selectedDate, "yyyy-MM-dd"),
			time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
			duration: defaultDuration,
			reason: prefill?.reason ?? "",
			notes: prefill?.notes ?? "",
			motifs: [],
		};
	};

	const form = useForm<Values>({
		resolver: zodResolver(schemaOf(t, reasonRequired)),
		defaultValues: defaults(),
	});
	/** The practitioner is already booked then: the message, until the user decides. */
	const [overlap, setOverlap] = useState<string | null>(null);
	// A new appointment for a patient without a file yet: create it first, as Patient sans rendez-vous does.
	const canCreatePatient = !event && !patientLocked;
	const [tab, setTab] = useState<"existing" | "new">("existing");
	const walkIn = useTranslations("agenda.walkIn");
	const patientTabs = canCreatePatient && (
		<Tabs value={tab} onValueChange={(v) => setTab(v as "existing" | "new")}>
			<TabsList className="w-full">
				<TabsTrigger value="existing">{walkIn("existing")}</TabsTrigger>
				<TabsTrigger value="new">{walkIn("new")}</TabsTrigger>
			</TabsList>
		</Tabs>
	);
	const { errors, isSubmitting } = form.formState;
	const durations = [
		...new Set([...DURATIONS, form.getValues("duration")]),
	].sort((a, b) => a - b);
	const [date, time, duration, practitionerId] = useWatch({
		control: form.control,
		name: ["date", "time", "duration", "practitionerId"],
	});
	const slotStart =
		date && /^\d{2}:\d{2}$/.test(time) ? new Date(`${date}T${time}`) : null;
	// Refused (the API too), unless an existing appointment simply keeps its time.
	const keepsTime =
		!!event &&
		!!slotStart &&
		slotStart.getTime() === parseISO(event.startDate).getTime() &&
		duration ===
			differenceInMinutes(parseISO(event.endDate), parseISO(event.startDate));
	const outsideHours =
		slotStart &&
		!keepsTime &&
		!Number.isNaN(slotStart.getTime()) &&
		!isWithinWorkingHours(
			slotStart,
			addMinutes(slotStart, duration),
			scheduleFor(practitionerId),
		)
			? slotStart
			: null;

	/** Why the slot can't be booked: a public holiday, a closure, an absence, or the hours. */
	const closedReason = (day: Date) => {
		const holiday = holidayOn(day);
		if (holiday)
			return t("holiday", { holiday: tc(`holidays.names.${holiday.key}`) });
		const closure = closureOn(day, practitionerId);
		if (closure) {
			const kind = kinds(closure.kind).toLowerCase();
			return closure.practitionerId
				? t("practitionerAbsent", {
						practitioner: closure.practitionerName ?? "",
						kind,
					})
				: t("cabinetClosed", { kind });
		}
		return t("closed", {
			day: fmt(day, "EEEE"),
			hours: format
				.periods(
					openingHours[String(day.getDay()) as keyof typeof openingHours],
				)
				.toLowerCase(),
		});
	};

	const save = async (values: Values, allowOverlap: boolean) => {
		const startsAt = new Date(`${values.date}T${values.time}`);
		try {
			const saved = await api<{ id: string }>(event ? `/appointments/${event.id}` : "/appointments", {
				method: event ? "PUT" : "POST",
				body: JSON.stringify({
					patientId: values.patient!.id,
					practitionerId: values.practitionerId,
					startsAt: startsAt.toISOString(),
					endsAt: addMinutes(startsAt, values.duration).toISOString(),
					reason: values.reason,
					notes: values.notes,
					motifs: values.motifs,
					allowOverlap,
				}),
			});
			if (!event) await onBooked?.(saved.id);
			toast.success(event ? t("edited") : t("added"));
			await queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY });
			setOpen(false);
		} catch (err) {
			if (err instanceof ApiError && err.code === "SLOT_TAKEN") {
				setOverlap(err.message);
				return;
			}
			form.setError("root", {
				message: err instanceof Error ? err.message : t("saveError"),
			});
		}
	};
	const onSubmit = form.handleSubmit((values) => {
		setOverlap(null);
		return save(values, false);
	});

	// The new file, in the same window; the appointment's fields keep what was typed.
	if (tab === "new") {
		return (
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent className="flex max-h-[92svh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
					<DialogHeader className="border-b p-3">
						<DialogTitle>{t("newTitle")}</DialogTitle>
						<DialogDescription>{t("newPatientHint")}</DialogDescription>
					</DialogHeader>
					<div className="border-b p-3">{patientTabs}</div>
					<PatientForm
						defaultValues={EMPTY_PATIENT}
						submitLabel={walkIn("createAndContinue")}
						autoFocus={false}
						onCancel={() => setTab("existing")}
						onSaved={(created) => {
							// Back to the appointment, the new file already chosen.
							form.setValue(
								"patient",
								{
									id: created.id,
									firstName: created.firstName,
									lastName: created.lastName,
									fileNumber: created.fileNumber,
								},
								{ shouldValidate: true },
							);
							setTab("existing");
						}}
					/>
				</DialogContent>
			</Dialog>
		);
	}

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogContent
				className={
					dayView
						? "max-h-[95svh] overflow-y-auto sm:max-w-[920px]"
						: "sm:max-w-[560px]"
				}
			>
				<div
					className={cn(
						dayView && "grid gap-6 md:grid-cols-[minmax(0,1fr)_288px]",
					)}
				>
					<form
						onSubmit={onSubmit}
						noValidate
						className="grid content-start gap-4"
					>
						<DialogHeader>
							<DialogTitle>
								{event ? t("editTitle") : t("newTitle")}
							</DialogTitle>
							<DialogDescription>
								{users.length ? t("slotHint") : t("noPractitioner")}
							</DialogDescription>
						</DialogHeader>

						<FieldGroup className="gap-4">
							{patientTabs}
							{patientLocked ? (
								<NoShowNote count={patient?.noShows} />
							) : (
							<Controller
								control={form.control}
								name="patient"
								render={({ field }) => (
									<Field data-invalid={!!errors.patient}>
										<FieldLabel htmlFor="appointment-patient">
											{t("patient")}
										</FieldLabel>
										<PatientPicker
											id="appointment-patient"
											value={field.value}
											onChange={field.onChange}
											invalid={!!errors.patient}
										/>
										<FieldError errors={[errors.patient]} />
										<NoShowNote
											count={(field.value as PickedPatient | null)?.noShows}
										/>
										{!event && field.value && (
											<UpcomingAppointmentNotice
												patientId={(field.value as PickedPatient).id}
												afterToday
												walkIn={() => {
													const v = form.getValues();
													return { practitionerId: v.practitionerId, reason: v.reason, motifs: v.motifs, notes: v.notes };
												}}
												onWalkedIn={() => setOpen(false)}
											/>
										)}
										{canCreatePatient && !field.value && (
											<p className="text-muted-foreground text-xs">
												{walkIn("notFound")}{" "}
												<button
													type="button"
													className="text-primary font-medium hover:underline"
													onClick={() => setTab("new")}
												>
													{walkIn("createFile")}
												</button>
											</p>
										)}
									</Field>
								)}
							/>
							)}

							{/* One doctor in the space: nothing to choose (already set). */}
							{showPractitioner && (
								<Controller
									control={form.control}
									name="practitionerId"
									render={({ field }) => (
									<Field data-invalid={!!errors.practitionerId}>
										<FieldLabel htmlFor="appointment-practitioner">
											{t("practitioner")}
										</FieldLabel>
										<Select value={field.value} onValueChange={field.onChange}>
											<SelectTrigger
												id="appointment-practitioner"
												className="w-full"
												aria-invalid={!!errors.practitionerId}
											>
												<SelectValue placeholder={t("choose")} />
											</SelectTrigger>
											<SelectContent>
												{users.map((u) => (
													<SelectItem key={u.id} value={u.id}>
														{u.name}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
										<FieldError errors={[errors.practitionerId]} />
									</Field>
									)}
								/>
							)}

							<div className="grid gap-4 sm:grid-cols-3">
								<Field data-invalid={!!errors.date}>
									<FieldLabel htmlFor="appointment-date">
										{t("date")}
									</FieldLabel>
									<Controller
										control={form.control}
										name="date"
										render={({ field }) => (
											<DatePicker
												id="appointment-date"
												value={field.value}
												onChange={field.onChange}
												invalid={!!errors.date}
											/>
										)}
									/>
									<FieldError errors={[errors.date]} />
								</Field>
								<Field data-invalid={!!errors.time}>
									<FieldLabel htmlFor="appointment-time">
										{t("time")}
									</FieldLabel>
									<Input
										id="appointment-time"
										type="time"
										step={300}
										aria-invalid={!!errors.time}
										{...form.register("time")}
									/>
									<FieldError errors={[errors.time]} />
								</Field>
								<Controller
									control={form.control}
									name="duration"
									render={({ field }) => (
										<Field>
											<FieldLabel htmlFor="appointment-duration">
												{t("duration")}
											</FieldLabel>
											<Select
												value={String(field.value)}
												onValueChange={(v) => field.onChange(Number(v))}
											>
												<SelectTrigger
													id="appointment-duration"
													className="w-full"
												>
													<SelectValue />
												</SelectTrigger>
												<SelectContent>
													{durations.map((d) => (
														<SelectItem key={d} value={String(d)}>
															{format.duration(d)}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
										</Field>
									)}
								/>
							</div>

							{outsideHours && (
								<p
									role="alert"
									className="text-destructive -mt-2 flex items-start gap-1.5 text-xs"
								>
									<IconClock className="mt-px size-3.5 shrink-0" />
									<span>{closedReason(outsideHours)}</span>
								</p>
							)}

							<Field data-invalid={!!errors.reason}>
								<FieldLabel htmlFor="appointment-reason">
									{t("reason")}
								</FieldLabel>
								<Controller
									control={form.control}
									name="reason"
									render={({ field }) => (
										// A motif typed before tarifs were used stays shown as it is.
										<ActPicker
											id="appointment-reason"
											acts={acts.data ?? []}
											value={field.value}
											onChange={(act) => field.onChange(act?.name ?? "")}
											none={reasonRequired ? undefined : t("noReason")}
											placeholder={t("reasonPlaceholder")}
											invalid={!!errors.reason}
											disabled={
												acts.isPending ||
												(acts.data?.length === 0 && !field.value)
											}
										/>
									)}
								/>
								{acts.isSuccess && acts.data.length === 0 && (
									<p className="text-muted-foreground text-xs">{t("noActs")}</p>
								)}
								<FieldError errors={[errors.reason]} />
							</Field>

							<Field>
								<FieldLabel htmlFor="appointment-motifs">
									{t("motifs")}
								</FieldLabel>
								<Controller
									control={form.control}
									name="motifs"
									render={({ field }) => (
										<MotifPicker id="appointment-motifs" value={field.value} onChange={field.onChange} />
									)}
								/>
							</Field>


							<Field data-invalid={!!errors.notes}>
								<FieldLabel htmlFor="appointment-notes">
									{t("notes")}
								</FieldLabel>
								<Textarea
									id="appointment-notes"
									rows={2}
									placeholder={t("optional")}
									{...form.register("notes")}
								/>
							</Field>
						</FieldGroup>

						{errors.root && (
							<p role="alert" className="text-destructive text-sm">
								{errors.root.message}
							</p>
						)}
						{overlap && (
							<Notice
								tone="warning"
								size="sm"
								role="alert"
								icon={IconWarning}
								title={overlap}
								action={
									<NoticeAction
										tone="warning"
										disabled={isSubmitting || !!outsideHours}
										onClick={form.handleSubmit((values) => save(values, true))}
									>
										{t("bookAnyway")}
									</NoticeAction>
								}
							>
								{t("bookQuestion")}
							</Notice>
						)}

						<DialogFooter className={cn(dayView && "rounded-none")}>
							<Button
								type="button"
								variant="outline"
								onClick={() => setOpen(false)}
							>
								{t("cancel")}
							</Button>
							<Button
								type="submit"
								disabled={isSubmitting || !users.length || !!outsideHours}
							>
								{isSubmitting && (
									<IconSpinner className="size-4 animate-spin" />
								)}
								{event ? t("save") : t("add")}
							</Button>
						</DialogFooter>
					</form>
					{dayView && (
						<DayAppointments
							date={date}
							practitionerId={practitionerId}
							onDateChange={(day) =>
								form.setValue("date", day, { shouldValidate: true })
							}
						/>
					)}
				</div>
			</DialogContent>
		</Dialog>
	);
}
