"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { differenceInCalendarDays, endOfDay } from "date-fns";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconCalendarCheck, IconSpinner, IconUserCheck } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/api-client";
import { type Appointment, APPOINTMENTS_KEY } from "@/lib/appointments";
import { actChip } from "@/lib/payments";
import { useFormat } from "@/lib/use-format";

/** What the walk-in uses when the form gives nothing: the booked appointment's own doctor, act and motifs. */
export type WalkInChoice = { practitionerId?: string; reason?: string; motifs?: string[]; notes?: string };

/**
 * The patient chosen already has an appointment still to come. Shown when
 * booking another one, or when they are at the desk without one: if they want
 * to be seen today, that appointment is deleted for good and they join the
 * waiting room « sans RDV ».
 */
export function UpcomingAppointmentNotice({
	patientId,
	exceptId,
	afterToday,
	walkIn,
	onWalkedIn,
}: {
	patientId: string;
	/** The appointment being edited, never its own rival. */
	exceptId?: string;
	/** Only the days after today (today's are checked in from the waiting room). */
	afterToday?: boolean;
	walkIn: () => WalkInChoice;
	onWalkedIn: () => void;
}) {
	const t = useTranslations("agenda.upcoming");
	const fmt = useFormat();
	const queryClient = useQueryClient();
	const [confirming, setConfirming] = useState(false);
	const [busy, setBusy] = useState(false);
	const list = useQuery({
		queryKey: ["patient-appointments", patientId],
		queryFn: () => api<Appointment[]>(`/appointments?patientId=${patientId}&includeCancelled=true`),
	});

	const from = afterToday ? endOfDay(new Date()) : new Date();
	const next = (list.data ?? [])
		.filter(
			(a) =>
				a.id !== exceptId &&
				(a.status === "scheduled" || a.status === "confirmed") &&
				new Date(a.startsAt) > from,
		)
		.sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
	if (!next) return null;

	const daysLeft = differenceInCalendarDays(new Date(next.startsAt), new Date());
	const when = t("when", {
		day: fmt.date(next.startsAt, { weekday: "long", day: "numeric", month: "long" }),
		time: fmt.clock(next.startsAt),
		doctor: next.practitioner.name,
	});

	async function receiveToday() {
		if (!next) return;
		setBusy(true);
		const choice = walkIn();
		try {
			// The walk-in first: should the deletion fail, the patient is still in the waiting room.
			await api("/appointments/walk-in", {
				method: "POST",
				body: JSON.stringify({
					patientId,
					practitionerId: choice.practitionerId || next.practitioner.id,
					reason: choice.reason || next.reason,
					motifs: choice.motifs?.length ? choice.motifs : next.motifs,
					notes: choice.notes || null,
				}),
			});
			await api(`/appointments/${next.id}`, { method: "DELETE" });
			toast.success(t("done"));
			setConfirming(false);
			onWalkedIn();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("error"));
		} finally {
			setBusy(false);
			void queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY });
			void queryClient.invalidateQueries({ queryKey: ["patient-appointments", patientId] });
		}
	}

	return (
		<div role="status" className="overflow-hidden rounded-xl border border-amber-200 bg-amber-50/60 text-sm dark:border-amber-500/30 dark:bg-amber-500/10">
			<div className="flex items-center gap-3 p-3">
				{/* The day, as a calendar leaf. */}
				<span className="bg-background flex size-12 shrink-0 flex-col items-center justify-center rounded-xl border border-amber-200 leading-none dark:border-amber-500/30">
					<span className="text-[10px] font-medium text-amber-700 uppercase dark:text-amber-300 mt-1.5">
						{fmt.date(next.startsAt, { month: "short", day: undefined, year: undefined }).replace(".", "")}
					</span>
					<span className="text-foreground text-lg font-semibold tabular-nums">
						{fmt.date(next.startsAt, { day: "numeric", month: undefined, year: undefined })}
					</span>
				</span>
				<div className="min-w-0 flex-1">
					<p className="flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-200">
						<IconCalendarCheck className="size-3.5 shrink-0" />
						{t("title")}
						<span className="rounded-full bg-amber-200/70 px-1.5 py-px text-[11px] text-amber-900 dark:bg-amber-500/20 dark:text-amber-100">
							{t("inDays", { count: daysLeft })}
						</span>
					</p>
					<p className="text-foreground mt-1 truncate font-medium first-letter:uppercase">
						{fmt.date(next.startsAt, { weekday: "long", day: "numeric", month: "long", year: undefined })} · {fmt.clock(next.startsAt)}
					</p>
					<p className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs">
						<span className="truncate">{next.practitioner.name}</span>
						{next.reason && (
							<span className="max-w-40 shrink-0 truncate rounded-md px-1.5 py-px font-medium" style={actChip(next.reasonColor ?? "gray")}>
								{next.reason}
							</span>
						)}
					</p>
				</div>
			</div>
			<div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 bg-amber-100/40 px-3 py-2 dark:border-amber-500/30 dark:bg-amber-500/5">
				<p className="text-xs text-amber-900/80 dark:text-amber-200/80">{t("hereToday")}</p>
				<Button type="button" size="sm" variant="default" onClick={() => setConfirming(true)}>
					<IconUserCheck /> {t("receiveToday")}
				</Button>
			</div>

			<Dialog open={confirming} onOpenChange={(open) => !busy && setConfirming(open)}>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>{t("confirmTitle")}</DialogTitle>
						<DialogDescription>{t("confirmText", { when })}</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button variant="outline" onClick={() => setConfirming(false)} disabled={busy}>
							{t("cancel")}
						</Button>
						<Button variant="destructive" onClick={receiveToday} disabled={busy}>
							{busy && <IconSpinner className="animate-spin" />}
							{t("confirm")}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
