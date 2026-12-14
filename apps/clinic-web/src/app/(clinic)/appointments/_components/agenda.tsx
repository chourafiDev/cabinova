"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { format, subDays } from "date-fns";
import { useTranslations } from "next-intl";
import { parseAsArrayOf, parseAsIsoDate, parseAsString, parseAsStringEnum, useQueryStates } from "nuqs";
import { useMemo } from "react";

import { ClientContainer } from "@/calendar/components/client-container";
import { AppointmentDialogsProvider } from "@/calendar/components/dialogs/appointment-dialogs";
import { AppointmentPanel } from "@/calendar/components/dialogs/appointment-panel";
import { CalendarProvider } from "@/calendar/contexts/calendar-context";
import type { TCalendarView } from "@/calendar/types";
import { api } from "@/lib/api-client";
import {
	type Appointment,
	APPOINTMENT_STATUSES,
	APPOINTMENTS_KEY,
	type AppointmentStatus,
	type Practitioner,
	toEvent,
	visibleRange,
} from "@/lib/appointments";
import type { OpeningHours } from "@/lib/session";
import { CLOSURES_KEY, type Closure } from "@/lib/closures";
import { cn } from "@/lib/utils";
import { BookFromUrl, EditFromUrl } from "./book-from-url";

const VIEWS = ["day", "week", "month", "year", "agenda"] as const satisfies TCalendarView[];

const searchParams = {
	view: parseAsStringEnum<TCalendarView>([...VIEWS]).withDefault("week"),
	date: parseAsIsoDate,
	practitioner: parseAsString.withDefault("all"),
	/** The statuses shown (?statut=confirmed,arrived); none: every one. */
	statut: parseAsArrayOf(parseAsStringEnum<AppointmentStatus>([...APPOINTMENT_STATUSES])).withDefault([]),
	/** The acts shown, by name (?acte=Consultation,ECG); none: every one. */
	acte: parseAsArrayOf(parseAsString).withDefault([]),
	/** Patient id: open the booking dialog for them (link from the patient file). */
	book: parseAsString,
	/** Appointment id: open its edit form (from État du jour). */
	modifier: parseAsString,
};

/** Agenda page: big-calendar views on the appointments API. View, date and practitioner live in the URL. */
export function Agenda({
	practitioners,
	canWrite,
	openingHours,
	defaultDuration,
	openHolidays,
}: {
	practitioners: Practitioner[];
	canWrite: boolean;
	openingHours: OpeningHours;
	defaultDuration: number;
	/** The public holidays the cabinet works (keys). */
	openHolidays: string[];
}) {
	const [{ view, date, practitioner, statut, acte, book, modifier }, setParams] = useQueryStates(searchParams, { history: "replace" });
	const selectedDate = useMemo(() => date ?? new Date(), [date]);
	const t = useTranslations("agenda");
	const range = visibleRange(view, selectedDate);

	const { data, isFetching, isError } = useQuery({
		queryKey: [...APPOINTMENTS_KEY, range.from.toISOString(), range.to.toISOString()],
		queryFn: () =>
			api<Appointment[]>(
				// Cancelled visits and no-shows too: they stay visible, without taking the slot.
				`/appointments?${new URLSearchParams({ from: range.from.toISOString(), to: range.to.toISOString(), includeCancelled: "true" })}`,
			),
		placeholderData: keepPreviousData,
	});

	// Congés et absences over the same days (the range ends the day before `to`).
	const days = { from: format(range.from, "yyyy-MM-dd"), to: format(subDays(range.to, 1), "yyyy-MM-dd") };
	const { data: closures } = useQuery({
		queryKey: [...CLOSURES_KEY, days.from, days.to],
		queryFn: () => api<Closure[]>(`/closures?${new URLSearchParams(days)}`),
		placeholderData: keepPreviousData,
	});

	const events = useMemo(() => {
		const acts = new Set(acte.map((a) => a.toLowerCase()));
		return (data ?? [])
			// Walk-ins (Patient sans rendez-vous) live in the waiting room and Patients vus, not on the calendar.
			.filter((a) => !a.walkIn)
			.filter((a) => statut.length === 0 || statut.includes(a.status))
			.filter((a) => acts.size === 0 || (!!a.reason && acts.has(a.reason.toLowerCase())))
			.map(toEvent);
	}, [data, statut, acte]);
	const users = useMemo(() => practitioners.map((p) => ({ ...p, picturePath: null })), [practitioners]);

	return (
		<CalendarProvider
			users={users}
			events={events}
			view={view}
			setView={(v) => setParams({ view: v })}
			selectedDate={selectedDate}
			// "Today" clears the param: a bookmarked agenda always opens on the current day.
			setSelectedDate={(d) =>
				setParams({ date: format(d, "yyyy-MM-dd") === format(new Date(), "yyyy-MM-dd") ? null : d })
			}
			selectedUserId={practitioner}
			setSelectedUserId={(id) => setParams({ practitioner: id === "all" ? null : id })}
			selectedStatuses={statut}
			setSelectedStatuses={(statuses) => setParams({ statut: statuses.length ? statuses : null })}
			selectedActs={acte}
			setSelectedActs={(acts) => setParams({ acte: acts.length ? acts : null })}
			canWrite={canWrite}
			openingHours={openingHours}
			defaultDuration={defaultDuration}
			openHolidays={openHolidays}
			closures={closures}
		>
			<AppointmentDialogsProvider>
				{book && canWrite && <BookFromUrl patientId={book} onDone={() => setParams({ book: null })} />}
				{modifier && canWrite && data && (
					<EditFromUrl appointment={data.find((a) => a.id === modifier)} onDone={() => setParams({ modifier: null })} />
				)}
				{isError && (
					<p className="text-destructive mb-2 text-sm">{t("loadError")}</p>
				)}
				<div className="flex items-start gap-3">
					<div className={cn("min-w-0 flex-1 transition-opacity", isFetching && "opacity-70")}>
						<ClientContainer view={view} />
					</div>
					<AppointmentPanel />
				</div>
			</AppointmentDialogsProvider>
		</CalendarProvider>
	);
}
