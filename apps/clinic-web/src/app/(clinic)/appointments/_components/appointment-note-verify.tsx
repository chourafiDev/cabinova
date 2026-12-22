"use client";

import { moroccoDay } from "@cabinova/morocco-time";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { IconCalendarEdit } from "@/components/icons";
import { openQuickBooking } from "@/components/quick-booking";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { api } from "@/lib/api-client";
import { appointmentNotesKey, noonOf } from "@/lib/appointment-notes";
import { type Appointment, APPOINTMENTS_KEY } from "@/lib/appointments";
import { useFormat } from "@/lib/use-format";

/**
 * In Patients vus, for the desk: the doctor's Note RDV not booked yet.
 * « Vérifier » opens the booking form filled from it (act, day, doctor,
 * comment); the desk keeps the day or picks another and saves. Then the
 * note is done and the button goes.
 */
export function AppointmentNoteVerify({ patient }: { patient: Appointment["patient"] }) {
	const t = useTranslations("patients.appointmentNotes");
	const format = useFormat();
	const queryClient = useQueryClient();
	const n = patient.appointmentNote;
	if (!n) return null;

	const verify = () => {
		const today = moroccoDay();
		openQuickBooking(
			{
				id: patient.id,
				firstName: patient.firstName,
				lastName: patient.lastName,
				fileNumber: patient.fileNumber,
				noShows: patient.noShows,
			},
			{
				// A day already past opens on today.
				date: n.targetOn < today ? today : n.targetOn,
				reason: n.act,
				notes: n.note ?? undefined,
				practitionerId: n.practitioner?.id,
				onBooked: async (appointmentId) => {
					await api(`/appointment-notes/${n.id}/booked`, {
						method: "POST",
						body: JSON.stringify({ appointmentId }),
					}).catch(() => undefined);
					await queryClient.invalidateQueries({ queryKey: appointmentNotesKey(patient.id) });
					await queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY });
				},
			},
		);
	};

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<Button type="button" size="sm" variant="warning" onClick={verify}>
					<IconCalendarEdit /> {t("verify")}
				</Button>
			</TooltipTrigger>
			<TooltipContent side="left" className="block max-w-72 space-y-0.5 text-start">
				<p className="font-medium">
					{n.practitioner ? t("from", { doctor: n.practitioner.name }) : t("title")}
				</p>
				<p>
					{t("plan", {
						act: n.act,
						delay: t(n.unit === "days" ? "inDays" : "inMonths", { count: n.amount }),
						date: format.date(noonOf(n.targetOn), { weekday: "long", day: "numeric", month: "long" }),
					})}
				</p>
				{n.note && <p className="italic">« {n.note} »</p>}
			</TooltipContent>
		</Tooltip>
	);
}
