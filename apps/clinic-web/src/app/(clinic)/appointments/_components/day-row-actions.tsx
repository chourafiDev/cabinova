"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { DOCTOR_STATUSES, NEXT_STEP } from "@/calendar/components/dialogs/appointment-panel";
import { useCurrentUser } from "@/components/current-user";
import { IconEdit, IconFolderOpen, IconMore, IconSpinner, IconStatus, IconTrash } from "@/components/icons";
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
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/lib/api-client";
import { APPOINTMENT_STATUSES, type Appointment, type AppointmentStatus, APPOINTMENTS_KEY, patchAppointment } from "@/lib/appointments";
import { can } from "@/lib/permissions";
import { fullName } from "@/lib/patients";
import { useWaitingActions } from "@/lib/use-waiting-actions";

/**
 * The agenda panel's actions on an État du jour row: the next step
 * (Arrivé / Ouvrir le dossier) as a button, then Statut, Modifier
 * and Supprimer définitivement in a menu. `onEdit` opens it in the agenda.
 */
export function DayRowActions({ appointment: a, onEdit }: { appointment: Appointment; onEdit: (a: Appointment) => void }) {
	const user = useCurrentUser();
	const queryClient = useQueryClient();
	const waiting = useWaitingActions();
	const panel = useTranslations("agenda.panel");
	const statusLabel = useTranslations("common.appointmentStatus");
	const [busy, setBusy] = useState(false);
	const [deleting, setDeleting] = useState(false);

	if (!can(user, "agenda")) return null;
	const doctor = can(user, "medical");
	const step = NEXT_STEP[a.status];
	const next = step && (doctor || !DOCTOR_STATUSES.includes(step.status)) ? step : undefined;
	const lockedForDesk = !doctor && DOCTOR_STATUSES.includes(a.status);
	const pending = busy || waiting.busy === a.id;
	const refresh = () => {
		void queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY });
		void queryClient.invalidateQueries({ queryKey: ["patient-appointments", a.patient.id] });
	};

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
			refresh();
		}
	}

	async function remove() {
		setBusy(true);
		try {
			await api(`/appointments/${a.id}`, { method: "DELETE" });
			toast.success(panel("deleted"));
			setDeleting(false);
			refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : panel("deleteError"));
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="flex items-center justify-end gap-1.5">
			{next && (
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
			)}
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button type="button" variant="outline" size="icon-sm" disabled={pending} aria-label={panel("actions")}>
						<IconMore className="size-4" />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="min-w-66">
					<DropdownMenuSub>
						<DropdownMenuSubTrigger disabled={lockedForDesk}>
							<IconStatus /> {panel("status")}
						</DropdownMenuSubTrigger>
						<DropdownMenuSubContent className="min-w-48">
							{APPOINTMENT_STATUSES.filter((s) => s !== a.status && (doctor || !DOCTOR_STATUSES.includes(s))).map((s) => (
								<DropdownMenuItem key={s} onSelect={() => setStatus(s)} variant={s === "cancelled" ? "destructive" : "default"}>
									{statusLabel(s)}
								</DropdownMenuItem>
							))}
						</DropdownMenuSubContent>
					</DropdownMenuSub>
					{a.status !== "completed" && (
						<DropdownMenuItem onSelect={() => onEdit(a)}>
							<IconEdit /> {panel("edit")}
						</DropdownMenuItem>
					)}
					<DropdownMenuSeparator />
					<DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
						<IconTrash /> {panel("delete")}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>

			<Dialog open={deleting} onOpenChange={(open) => !busy && setDeleting(open)}>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>{panel("deleteTitle", { name: fullName(a.patient) })}</DialogTitle>
						<DialogDescription>{panel("deleteHint")}</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button variant="outline" onClick={() => setDeleting(false)} disabled={busy}>
							{panel("deleteCancel")}
						</Button>
						<Button variant="destructive" onClick={remove} disabled={busy}>
							{busy && <IconSpinner className="animate-spin" />}
							{panel("deleteConfirm")}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
