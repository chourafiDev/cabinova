"use client";

import { useTranslations } from "next-intl";
import { VitalsForm } from "@/app/(clinic)/patients/_components/vitals-tab";
import { Sheet, SheetContent, SHEET_AT_END, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Appointment } from "@/lib/appointments";
import { formatFileNumber, fullName } from "@/lib/patients";

/** Salle d'attente › Constantes: the staff takes a waiting patient's constantes; the sheet closes once saved. */
export function VitalsSheet({ appointment, onOpenChange }: { appointment: Appointment | null; onOpenChange: (open: boolean) => void }) {
	const t = useTranslations("patients.vitals");
	return (
		<Sheet open={!!appointment} onOpenChange={onOpenChange}>
			<SheetContent className={`w-full gap-0 data-[side=right]:sm:max-w-2xl ${SHEET_AT_END}`}>
				{appointment && (
					<>
						<SheetHeader className="border-b p-5">
							<SheetTitle className="text-xl">
								{t("take")} · {fullName(appointment.patient)}
							</SheetTitle>
							<SheetDescription>
								{formatFileNumber(appointment.patient.fileNumber)} · {t("sheetDescription")}
							</SheetDescription>
						</SheetHeader>
						<div className="min-h-0 flex-1 overflow-y-auto p-5">
							<VitalsForm key={appointment.id} patientId={appointment.patient.id} onSaved={() => onOpenChange(false)} />
						</div>
					</>
				)}
			</SheetContent>
		</Sheet>
	);
}
