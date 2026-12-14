"use client";

import { useQuery } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import { useEffect, useMemo, useState } from "react";
import { AppointmentFormDialog } from "@/calendar/components/dialogs/appointment-form-dialog";
import { CalendarProvider } from "@/calendar/contexts/calendar-context";
import { useCurrentUser } from "@/components/current-user";
import type { PickedPatient } from "@/components/patient-picker";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import type { Practitioner } from "@/lib/appointments";
import { CLOSURES_KEY, type Closure } from "@/lib/closures";
import { can } from "@/lib/permissions";
import type { OpeningHours } from "@/lib/session";
import type { AgendaSettings } from "@/lib/settings";

/** Window event that opens the booking dialog over the current page. */
const QUICK_BOOKING_EVENT = "cabinova:book";

/**
 * A patient calls: the appointment is booked from wherever the desk is,
 * over the current page (patient search or a new file, the day's
 * appointments beside the form). The patient, when already known.
 */
export function openQuickBooking(patient?: PickedPatient) {
	window.dispatchEvent(new CustomEvent<PickedPatient | null>(QUICK_BOOKING_EVENT, { detail: patient ?? null }));
}

/** The booking dialog for the whole app (clinic layout): opened by openQuickBooking. */
export function QuickBooking({ openingHours }: { openingHours: OpeningHours }) {
	const user = useCurrentUser();
	const allowed = can(user, "agenda");
	const [booking, setBooking] = useState<{ key: number; patient: PickedPatient | null } | null>(null);
	const [selectedDate, setSelectedDate] = useState(() => new Date());
	const open = booking !== null;

	useEffect(() => {
		if (!allowed) return;
		const onBook = (e: Event) => {
			setSelectedDate(new Date());
			setBooking((b) => ({ key: (b?.key ?? 0) + 1, patient: (e as CustomEvent<PickedPatient | null>).detail }));
		};
		window.addEventListener(QUICK_BOOKING_EVENT, onBook);
		return () => window.removeEventListener(QUICK_BOOKING_EVENT, onBook);
	}, [allowed]);

	// What the form needs from the agenda, loaded on the first opening.
	const practitioners = useQuery({
		queryKey: ["appointments", "practitioners"],
		queryFn: () => api<Practitioner[]>("/appointments/practitioners"),
		enabled: open,
		staleTime: 5 * 60_000,
	});
	const agenda = useQuery({
		queryKey: ["settings", "agenda"],
		queryFn: () => api<AgendaSettings>("/settings/agenda"),
		enabled: open,
		staleTime: 5 * 60_000,
	});
	// Congés et absences over the coming year.
	const days = useMemo(() => {
		const today = new Date();
		return { from: format(today, "yyyy-MM-dd"), to: format(addDays(today, 365), "yyyy-MM-dd") };
	}, []);
	const { data: closures } = useQuery({
		queryKey: [...CLOSURES_KEY, days.from, days.to],
		queryFn: () => api<Closure[]>(`/closures?${new URLSearchParams(days)}`),
		enabled: open,
	});
	const users = useMemo(
		() => (practitioners.data ?? []).map((p) => ({ ...p, picturePath: null })),
		[practitioners.data],
	);

	if (!booking || !agenda.data || !practitioners.data) return null;
	// A doctor books for themself by default.
	const doctor = users.some((u) => u.id === user.id) ? user.id : "all";
	return (
		<CalendarProvider
			users={users}
			events={[]}
			view="day"
			setView={() => {}}
			selectedDate={selectedDate}
			setSelectedDate={setSelectedDate}
			selectedUserId={doctor}
			setSelectedUserId={() => {}}
			selectedStatuses={[]}
			setSelectedStatuses={() => {}}
			canWrite
			openingHours={openingHours}
			defaultDuration={agenda.data.defaultAppointmentMinutes}
			openHolidays={agenda.data.openHolidays}
			closures={closures}
		>
			<AppointmentFormDialog
				key={booking.key}
				patient={booking.patient ?? undefined}
				dayView
				open
				onOpenChange={(next) => !next && setBooking(null)}
			/>
		</CalendarProvider>
	);
}

/** Any button that books over the current page (usable from a server component). */
export function QuickBookingTrigger({
	patient,
	...props
}: Omit<React.ComponentProps<typeof Button>, "onClick" | "asChild"> & { patient?: PickedPatient }) {
	return <Button type="button" {...props} onClick={() => openQuickBooking(patient)} />;
}
