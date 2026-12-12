import { useQuery } from "@tanstack/react-query";
import { addDays, parseISO, startOfDay } from "date-fns";
import { api } from "@/lib/api-client";
import { type Appointment, APPOINTMENTS_KEY } from "@/lib/appointments";

/**
 * Today's appointments, cancelled ones too (who left the waiting room),
 * refreshed often: other desks check patients in too. Under the agenda's
 * key, so a status change shows on both.
 */
export function useToday(day?: string) {
	// A past day ("YYYY-MM-DD", Patients vus) doesn't change: no polling.
	const from = startOfDay(day ? parseISO(day) : new Date());
	const to = addDays(from, 1);
	const range = { from: from.toISOString(), to: to.toISOString() };
	return useQuery({
		queryKey: [...APPOINTMENTS_KEY, range.from, range.to, "with-cancelled"],
		queryFn: () => api<Appointment[]>(`/appointments?${new URLSearchParams({ ...range, includeCancelled: "true" })}`),
		refetchInterval: day ? false : 30_000,
	});
}

const byArrival = (a: Appointment, b: Appointment) => (a.arrivedAt ?? "").localeCompare(b.arrivedAt ?? "");

/** The waiting room today: who waits (arrival order), who is with a doctor, who was seen, who left unseen. */
export function useWaiting(day?: string) {
	const query = useToday(day);
	const today = query.data ?? [];
	return {
		...query,
		waiting: today.filter((a) => a.status === "arrived").sort(byArrival),
		inConsultation: today.filter((a) => a.status === "in_consultation").sort(byArrival),
		// Seen today, the latest first: the desk checks them out.
		seen: today
			.filter((a) => a.status === "completed")
			.sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? "")),
		left: today
			.filter((a) => a.status === "cancelled" && a.leftAt)
			.sort((a, b) => (b.leftAt ?? "").localeCompare(a.leftAt ?? "")),
	};
}
