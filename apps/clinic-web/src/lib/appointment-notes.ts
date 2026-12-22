// Note RDV (clinic-api /patients/:id/appointment-notes): the doctor asks the
// desk for the patient's next visit.

export type NoteUnit = "days" | "months";

/** As it comes with a patient (Patients vus). */
export type PendingNote = Pick<AppointmentNote, "id" | "act" | "amount" | "unit" | "targetOn" | "note" | "practitioner">;

export type AppointmentNote = {
	id: string;
	act: string;
	amount: number;
	unit: NoteUnit;
	/** "YYYY-MM-DD": the day it points to. */
	targetOn: string;
	note: string | null;
	createdAt: string;
	practitioner: { id: string; name: string } | null;
	createdBy: string | null;
};

export const appointmentNotesKey = (patientId: string) => ["appointment-notes", patientId];

/** As the API counts it: N days, or N months keeping the day (or the month's last). */
export function noteTarget(from: string, amount: number, unit: NoteUnit) {
	const [y, m, d] = from.split("-").map(Number) as [number, number, number];
	const pad = (n: number) => String(n).padStart(2, "0");
	if (unit === "days") {
		const day = new Date(Date.UTC(y, m - 1, d + amount));
		return day.toISOString().slice(0, 10);
	}
	const index = y * 12 + (m - 1) + amount;
	const year = Math.floor(index / 12);
	const month = (index % 12) + 1;
	const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
	return `${year}-${pad(month)}-${pad(Math.min(d, last))}`;
}

/** A day "YYYY-MM-DD" as a local date at noon (no time zone moves it). */
export const noonOf = (day: string) => new Date(`${day}T12:00:00`);
