"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { DOCTOR_STATUSES, NEXT_STEP } from "@/calendar/components/dialogs/appointment-panel";
import { useCurrentUser } from "@/components/current-user";
import { IconFolderOpen, IconSpinner } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import { type Appointment, type AppointmentStatus, APPOINTMENTS_KEY, patchAppointment } from "@/lib/appointments";
import { can } from "@/lib/permissions";
import { useWaitingActions } from "@/lib/use-waiting-actions";

/** The next step of an État du jour row (Arrivé / Ouvrir le dossier), as a button. */
export function DayRowActions({ appointment: a }: { appointment: Appointment }) {
	const user = useCurrentUser();
	const queryClient = useQueryClient();
	const waiting = useWaitingActions();
	const panel = useTranslations("agenda.panel");
	const statusLabel = useTranslations("common.appointmentStatus");
	const [busy, setBusy] = useState(false);

	if (!can(user, "agenda")) return null;
	const doctor = can(user, "medical");
	const step = NEXT_STEP[a.status];
	const next = step && (doctor || !DOCTOR_STATUSES.includes(step.status)) ? step : undefined;
	if (!next) return null;
	const pending = busy || waiting.busy === a.id;

	async function setStatus(status: AppointmentStatus) {
		setBusy(true);
		const undo = patchAppointment(queryClient, a.id, {
			status,
			...(status === "arrived" && { arrivedAt: new Date().toISOString() }),
		});
		try {
			await api(`/appointments/${a.id}/status`, { method: "POST", body: JSON.stringify({ status }) });
			toast.success(panel("statusChanged", { status: statusLabel(status).toLowerCase() }));
		} catch (err) {
			undo();
			toast.error(err instanceof Error ? err.message : panel("statusError"));
		} finally {
			setBusy(false);
			void queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY });
			void queryClient.invalidateQueries({ queryKey: ["patient-appointments", a.patient.id] });
		}
	}

	return (
		<div className="flex items-center justify-end">
			<Button
				type="button"
				size="sm"
				disabled={pending}
				onClick={() => (next.status === "in_consultation" ? waiting.openFile(a) : setStatus(next.status))}
			>
				{pending ? (
					<IconSpinner className="size-4 animate-spin" />
				) : (
					next.status === "in_consultation" && <IconFolderOpen className="size-4" />
				)}
				{panel(next.label)}
			</Button>
		</div>
	);
}
