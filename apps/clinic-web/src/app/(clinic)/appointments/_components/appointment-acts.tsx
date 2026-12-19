import { ActBadges } from "@/components/act-badge";
import { EmptyValue } from "@/components/empty-value";
import { type Appointment } from "@/lib/appointments";

/** The « Acte » cell of the lists: once billed, every act on the bill; before, the act booked. */
export function AppointmentActs({ appointment: a }: { appointment: Appointment }) {
	const billed = a.charge?.acts ?? [];
	const acts =
		billed.length > 0
			? billed
			: a.reason
				? [{ name: a.reason, short: a.reasonShort, color: a.reasonColor }]
				: [];
	if (acts.length === 0) return <EmptyValue kind="noReason" />;
	return <ActBadges acts={acts} />;
}
