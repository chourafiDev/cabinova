import type { QueryClient } from "@tanstack/react-query";
import type { PendingNote } from "./appointment-notes";
import {
  addDays,
  endOfMonth,
  endOfWeek,
  endOfYear,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from "date-fns";
import type { IEvent } from "@/calendar/interfaces";
import { WEEK } from "@/calendar/locale";
import type { TCalendarView, TEventColor } from "@/calendar/types";
import type { ActColor } from "./payments";

// Types and helpers of the Appointments API (clinic-api/src/appointments).

export const APPOINTMENT_STATUSES = [
	"scheduled",
	"confirmed",
	"arrived",
	"in_consultation",
	"completed",
	"no_show",
	"cancelled",
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/** A status's colour: badges, the status filter. Agenda events wear their act's colour instead. */
export const STATUS_COLORS: Record<AppointmentStatus, TEventColor> = {
	scheduled: "blue",
	confirmed: "purple",
	arrived: "amber",
	in_consultation: "orange",
	completed: "green",
	// Both stay in the agenda without taking the slot: an absence in grey,
	// a cancellation in red and struck through.
	no_show: "gray",
	cancelled: "red",
};

/** Absent or cancelled: still on the agenda (faded) without taking the slot, whatever the act's colour. */
export const released = (e: { status?: AppointmentStatus }) => e.status === "no_show" || e.status === "cancelled";

export type Appointment = {
	id: string;
	startsAt: string;
	endsAt: string;
	status: AppointmentStatus;
	reason: string | null;
	/** The act's abbreviation (Paramètres › Tarifs), when the reason is one of them. */
	reasonShort: string | null;
	/** The act's colour on the agenda, when the reason is one of them. */
	reasonColor: ActColor | null;
	notes: string | null;
	/** The motifs picked from the cabinet's list (Paramètres › Motifs). */
	motifs: string[];
	/** Précision, in the patient's words, beside the motifs (shown in the dossier's Motif). */
	motif: string | null;
	/** Checked in at the front desk (waiting room order). */
	arrivedAt: string | null;
	/** Came without an appointment (booked on arrival). */
	walkIn: boolean;
	/** Left the waiting room unseen (the visit is then cancelled). */
	leftAt: string | null;
	/** When the doctor took the patient (the visit's timer). */
	consultationStartedAt: string | null;
	/** When the doctor finished the visit. */
	completedAt: string | null;
	/** The visit's account (centimes), once acts were charged; `mutuelle`: it goes to the patient's mutuelle (answered at checkout). */
	charge: {
		total: number;
		paid: number;
		mutuelle: boolean;
		/** The acts billed, in order (`short`, `color`: the tarif's, none for a free line). */
		acts: { name: string; short: string | null; color: ActColor | null }[];
	} | null;
	patient: {
		id: string;
		firstName: string;
		lastName: string;
		fileNumber: number;
		phone: string | null;
		birthDate: string | null;
		sex: "male" | "female";
		/** How they came to the cabinet: a built-in key or the cabinet's own name (sourceLabel). */
		source: string | null;
		/** Health coverage scheme (shown with coverageLabel); "none" without one. */
		coverage: string;
		/** Missed appointments ("Absent"); flagged from NO_SHOW_RISK. */
		noShows: number;
		/** The doctor's Note RDV waiting to be booked (one at a time). */
		appointmentNote?: PendingNote | null;
	};
	practitioner: { id: string; name: string };
};

export type Practitioner = { id: string; name: string };

/** react-query key prefix of every appointments list (invalidate after a change). */
export const APPOINTMENTS_KEY = ["appointments"] as const;

/**
 * Shows a change on every loaded agenda before the server answers. Returns
 * the undo, for when it refuses; refetch afterwards either way.
 */
export function patchAppointment(queryClient: QueryClient, id: string, patch: Partial<Appointment>) {
	void queryClient.cancelQueries({ queryKey: APPOINTMENTS_KEY });
	const before = queryClient.getQueriesData<Appointment[]>({ queryKey: APPOINTMENTS_KEY });
	queryClient.setQueriesData<Appointment[]>({ queryKey: APPOINTMENTS_KEY }, (list) =>
		list?.map((a) => (a.id === id ? { ...a, ...patch } : a)),
	);
	return () => {
		for (const [key, list] of before) queryClient.setQueryData(key, list);
	};
}

export const toEvent = (a: Appointment): IEvent => ({
	id: a.id,
	startDate: a.startsAt,
	endDate: a.endsAt,
	title: `${a.patient.lastName.toUpperCase()} ${a.patient.firstName}`,
	// The act's colour; a motif that isn't an act (or none) in grey.
	color: a.reasonColor ?? "gray",
	description: a.reason ?? "",
	user: { id: a.practitioner.id, name: a.practitioner.name, picturePath: null },
	status: a.status,
	patient: a.patient,
	reason: a.reason,
	reasonShort: a.reasonShort,
	notes: a.notes,
	motifs: a.motifs,
	motif: a.motif,
});

/** Range to load for a view: the whole visible grid (month view shows adjacent days). */
export function visibleRange(view: TCalendarView, date: Date) {
	switch (view) {
		case "day":
			return { from: startOfDay(date), to: addDays(startOfDay(date), 1) };
		case "week":
			return { from: startOfWeek(date, WEEK), to: addDays(startOfWeek(date, WEEK), 7) };
		case "month":
		case "agenda":
			return {
				from: startOfWeek(startOfMonth(date), WEEK),
				to: addDays(endOfWeek(endOfMonth(date), WEEK), 1),
			};
		case "year":
			return { from: startOfYear(date), to: addDays(endOfYear(date), 1) };
	}
}

export const DURATIONS = [10, 15, 20, 30, 45, 60, 90, 120];

/** 30 → "30 min", 90 → "1 h 30". */
export function durationLabel(min: number, locale = "fr-MA") {
	const [minutes, hours] = locale.startsWith("ar") ? ["د", "س"] : ["min", "h"];
	if (min < 60) return `${min} ${minutes}`;
	const rest = min % 60;
	return `${Math.floor(min / 60)} ${hours}${rest ? ` ${String(rest).padStart(2, "0")}` : ""}`;
}

/** A motif of the cabinet's list (GET /appointment-motifs). */
export type AppointmentMotif = { id: string; name: string };
/** In Paramètres › Motifs, with the number of appointments booked with it. */
export type ManagedMotif = AppointmentMotif & { appointments: number };
export const APPOINTMENT_MOTIFS_KEY = ["appointment-motifs"] as const;
/** Longest motif name (clinic-api MOTIF_NAME_MAX) and most motifs on one appointment. */
export const MOTIF_NAME_MAX = 80;
export const MOTIFS_MAX = 10;

/** Motifs then précision, as one line of text ("HTA, Diabète · depuis 3 jours"). */
export const motifText = (a: { motifs?: string[]; motif?: string | null }) =>
	[(a.motifs ?? []).join(", "), a.motif?.trim()].filter(Boolean).join(" · ");
