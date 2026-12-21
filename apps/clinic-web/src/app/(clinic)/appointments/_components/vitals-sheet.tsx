"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { AddResult, BilanTab } from "@/app/(dossier)/dossier/[patientId]/_components/bilan-tab";
import { VitalsForm } from "@/app/(clinic)/patients/_components/vitals-tab";
import { GlycemiaGrid } from "@/components/glycemia-grid";
import { IconLab, IconTrash } from "@/components/icons";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { LeaveDialog } from "@/components/leave-dialog";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SHEET_AT_END, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api-client";
import type { Appointment } from "@/lib/appointments";
import type { LabResult } from "@/lib/lab-results";
import { formatFileNumber, fullName } from "@/lib/patients";
import { useCurrentUser } from "@/components/current-user";
import { can } from "@/lib/permissions";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";

type Tab = "vitals" | "bilan" | "glycemia";

const DESCRIPTION = { vitals: "sheetDescription", bilan: "bilanDescription", glycemia: "glycemiaDescription" } as const;

/**
 * Salle d'attente › a waiting patient: the staff takes the constantes (the
 * sheet closes once saved), enters the bilan the patient brought or copies
 * their Cycle glycémique sheet. All show in the doctor's dossier.
 */
export function VitalsSheet({ appointment, onOpenChange }: { appointment: Appointment | null; onOpenChange: (open: boolean) => void }) {
	const medical = can(useCurrentUser(), "medical");
	const t = useTranslations("patients.vitals");
	const [tab, setTab] = useState<Tab>("vitals");
	// A click outside, Escape or ✕ asks first; saving the constantes closes at once.
	const [leaving, setLeaving] = useState(false);
	const change = (open: boolean) => {
		if (!open) setTab("vitals");
		onOpenChange(open);
	};
	return (
		<>
		<Sheet open={!!appointment} onOpenChange={(open) => (open ? change(true) : setLeaving(true))}>
			<SheetContent
				className={`w-full gap-0 data-[side=right]:sm:max-w-2xl ${SHEET_AT_END}`}
			>
				{appointment && (
					<Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="flex min-h-0 flex-1 flex-col gap-0">
						<SheetHeader className="gap-3 border-b p-3">
							<div className="grid gap-1">
								<SheetTitle className="text-xl">{fullName(appointment.patient)}</SheetTitle>
								<SheetDescription>
									{formatFileNumber(appointment.patient.fileNumber)} · {t(DESCRIPTION[tab])}
								</SheetDescription>
							</div>
							<TabsList className="w-full">
								<TabsTrigger value="vitals">{t("tabVitals")}</TabsTrigger>
								<TabsTrigger value="bilan">{t("tabBilan")}</TabsTrigger>
								<TabsTrigger value="glycemia">{t("tabGlycemia")}</TabsTrigger>
							</TabsList>
						</SheetHeader>
						<div className="min-h-0 flex-1 overflow-y-auto p-3">
							<TabsContent value="vitals">
								<VitalsForm
									key={appointment.id}
									patientId={appointment.patient.id}
									visit={{ id: appointment.id, arrivedAt: appointment.arrivedAt }}
									onSaved={() => change(false)}
								/>
							</TabsContent>
							<TabsContent value="bilan">
								{/* As in the patient's sheet: a doctor reads the whole bilan (table and charts); the desk only adds. */}
								{medical ? (
									<BilanTab key={appointment.id} patientId={appointment.patient.id} appointmentId={appointment.id} />
								) : (
									<BilanPanel key={appointment.id} patientId={appointment.patient.id} appointmentId={appointment.id} />
								)}
							</TabsContent>
							<TabsContent value="glycemia">
								<GlycemiaGrid key={appointment.id} patientId={appointment.patient.id} appointmentId={appointment.id} />
							</TabsContent>
						</div>
					</Tabs>
				)}
			</SheetContent>
		</Sheet>
		<LeaveDialog
			open={leaving}
			onStay={() => setLeaving(false)}
			onLeave={() => {
				setLeaving(false);
				change(false);
			}}
		/>
		</>
	);
}

/**
 * The dossier's « Ajouter un résultat », then what was added here (the desk can't read the whole bilan).
 * Also in the patient's sheet, outside a visit.
 */
export function BilanPanel({ patientId, appointmentId }: { patientId: string; appointmentId: string | null }) {
	const t = useTranslations("patients.vitals");
	const bilan = useTranslations("dossier.bilan");
	const fmt = useFormat();
	const [added, setAdded] = useState<LabResult[]>([]);
	const [removing, setRemoving] = useState<string | null>(null);

	const remove = async (result: LabResult) => {
		setRemoving(result.id);
		try {
			await api(`/patients/${patientId}/lab-results/${result.id}`, { method: "DELETE" });
			setAdded((all) => all.filter((r) => r.id !== result.id));
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("bilanRemoveError"));
		} finally {
			setRemoving(null);
		}
	};

	return (
		<div className="grid grid-cols-1 gap-4">
			<section className={FRAME}>
				<header className={cn(FRAME_HEADER, "justify-start gap-2")}>
					<span className="bg-primary/10 text-primary flex size-6 items-center justify-center rounded-md">
						<IconLab className="size-3.5" />
					</span>
					<h3 className="text-sm font-medium">{bilan("add")}</h3>
				</header>
				<div className={cn(SHEET, "grid grid-cols-1 p-4")}>
					<AddResult patientId={patientId} appointmentId={appointmentId} onAdded={(r) => setAdded((all) => [...r, ...all])} />
				</div>
			</section>

			{added.length > 0 && (
				<section className={FRAME}>
					<header className={FRAME_HEADER}>
						<h3 className="text-sm font-medium">
							{t("bilanAdded")} <span className="text-muted-foreground font-normal tabular-nums">{added.length}</span>
						</h3>
					</header>
					<ul className={cn(SHEET, "divide-y")}>
						{added.map((r) => (
							<li key={r.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
								<span className="min-w-0 flex-1 truncate font-medium">{r.name}</span>
								<span className="tabular-nums">
									{r.value}
									{r.unit && <span className="text-muted-foreground"> {r.unit}</span>}
								</span>
								<span className="text-muted-foreground w-24 text-end text-xs tabular-nums">{fmt.date(r.takenOn)}</span>
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									disabled={removing === r.id}
									onClick={() => remove(r)}
									aria-label={bilan("removeTest", { name: r.name })}
									className="text-muted-foreground"
								>
									<IconTrash />
								</Button>
							</li>
						))}
					</ul>
				</section>
			)}
		</div>
	);
}
