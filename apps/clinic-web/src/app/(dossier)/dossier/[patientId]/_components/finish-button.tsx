"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconCheck, IconSpinner } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api-client";
import { type Appointment, APPOINTMENTS_KEY } from "@/lib/appointments";
import { fullName } from "@/lib/patients";

/**
 * Ends the visit: the notes and the price are saved first (no price, no
 * finish), then the certificate, then the visit is completed; `onFinished`
 * shows what to print (else back to the waiting room for the next patient).
 *
 * Reopened after it was finished (patient already "vu"), the same button
 * just saves the corrections and goes back: the visit stays completed.
 */
export function FinishButton({
	appointment,
	beforeFinish,
	checkPrice,
	onPriceMissing,
	onFinished,
}: {
	appointment: Appointment;
	beforeFinish: () => Promise<boolean>;
	/** Saves the visit's price; false (no act yet, or an error): the visit stays open. */
	checkPrice?: () => Promise<boolean>;
	/** The server refused to finish without a price: show where to add it. */
	onPriceMissing?: () => void;
	/** Done: the summary of this visit's documents (instead of going straight back). */
	onFinished?: () => void;
}) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [busy, setBusy] = useState(false);
	const t = useTranslations("dossier");

	const completed = appointment.status === "completed";
	if (!completed && appointment.status !== "in_consultation" && appointment.status !== "arrived") {
		return null;
	}

	async function finish() {
		setBusy(true);
		try {
			if (!(await beforeFinish())) {
				toast.error(t("save.error"));
				return;
			}
			// The notes are kept either way; the price must be there to finish.
			if (checkPrice && !(await checkPrice())) return;
			if (completed) {
				toast.success(t("finishUpdated", { patient: fullName(appointment.patient) }));
				void queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY });
				if (onFinished) onFinished();
				else router.push("/appointments");
				return;
			}
			await api(`/appointments/${appointment.id}/status`, {
				method: "POST",
				body: JSON.stringify({ status: "completed" }),
			});
			toast.success(t("finished", { patient: fullName(appointment.patient) }));
			void queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY });
			if (onFinished) onFinished();
			else router.push("/appointments");
		} catch (err) {
			if (err instanceof ApiError && err.code === "PRICE_MISSING") onPriceMissing?.();
			toast.error(err instanceof Error ? err.message : t("finishError"));
		} finally {
			setBusy(false);
		}
	}

	return (
		<Button variant="warning" onClick={finish} disabled={busy}>
			{busy ? <IconSpinner className="animate-spin" /> : <IconCheck />}
			{t("finish")}
		</Button>
	);
}
