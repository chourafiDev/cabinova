"use client";

import { EmptyValue } from "@/components/empty-value";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconActivity, IconHeartPulse, IconHistory, IconRuler, IconSpinner, IconThermometer } from "@/components/icons";
import { VitalsChips } from "@/components/vitals-chips";
import { Skeleton } from "@/components/ui/skeleton";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";
import { bmiOf, bmiCategory, toNumber } from "@/lib/consultations";
import { BLOOD_GROUPS } from "@/lib/patients";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { ARMS, bmiFor, INTEGER_MEASURES, MEASURES, type Measure, SECTIONS, type VitalSigns, vitalsKey } from "@/lib/vitals";

const ICONS = { general: IconRuler, endocrinology: IconActivity, cardio: IconHeartPulse, other: IconThermometer } as const;
const NONE = "none";

type Draft = Record<Measure, string> & { bloodGroup: string; note: string };

const empty = (): Draft => ({
	...(Object.fromEntries(Object.keys(MEASURES).map((m) => [m, ""])) as Record<Measure, string>),
	bloodGroup: NONE,
	note: "",
});

/** A saved measurement, back in the form to correct it. */
const draftOf = (v: VitalSigns): Draft => ({
	...(Object.fromEntries(Object.keys(MEASURES).map((m) => [m, v[m as Measure] == null ? "" : String(v[m as Measure])])) as Record<
		Measure,
		string
	>),
	bloodGroup: v.bloodGroup ?? NONE,
	note: v.note ?? "",
});

/** What's wrong with a typed value, or null. */
function problem(measure: Measure, text: string) {
	const value = toNumber(text);
	if (text.trim() === "") return null;
	const { min, max } = MEASURES[measure];
	if (value === null || value < min || value > max || (INTEGER_MEASURES.has(measure) && !Number.isInteger(value))) {
		return { min, max };
	}
	return null;
}

/**
 * Constantes, for the whole staff: the secretary or the nurse takes them
 * (Salle d'attente › Constantes), the doctor reads them in the dossier.
 */
export function VitalsForm({
	patientId,
	visit,
	onSaved,
}: {
	patientId: string;
	/** Salle d'attente: the visit they are taken for; what was already taken for it opens here, to correct. */
	visit?: { id: string; arrivedAt: string | null };
	onSaved?: () => void;
}) {
	const t = useTranslations("patients.vitals");
	const format = useFormat();
	const queryClient = useQueryClient();
	const vitals = useQuery({
		queryKey: vitalsKey(patientId),
		queryFn: () => api<VitalSigns[]>(`/patients/${patientId}/vitals`),
	});
	// The visit's measurement: linked to it, or (taken before the link existed) unlinked since the arrival.
	const existing = visit
		? (vitals.data?.find((v) => v.appointmentId === visit.id) ??
			(visit.arrivedAt
				? vitals.data?.find(
						(v) => !v.appointmentId && new Date(v.measuredAt).getTime() >= new Date(visit.arrivedAt!).getTime(),
					)
				: undefined))
		: undefined;
	const [draft, setDraft] = useState<Draft>(empty);
	// Loaded once it arrives (and again for another one), never over what is being typed.
	const [loaded, setLoaded] = useState<string | null>(null);
	if (existing && existing.id !== loaded) {
		setLoaded(existing.id);
		setDraft(draftOf(existing));
	}
	const [showErrors, setShowErrors] = useState(false);
	const set = (key: keyof Draft, value: string) => setDraft((d) => ({ ...d, [key]: value }));
	const refresh = () => queryClient.invalidateQueries({ queryKey: vitalsKey(patientId) });

	const lastHeight = vitals.data?.find((v) => v.heightCm != null)?.heightCm ?? null;
	const bmi = bmiOf(toNumber(draft.weightKg), toNumber(draft.heightCm) ?? lastHeight);
	const invalid = (Object.keys(MEASURES) as Measure[]).some((m) => problem(m, draft[m]));
	const filled = (Object.keys(MEASURES) as Measure[]).some((m) => draft[m].trim() !== "") || draft.bloodGroup !== NONE;
	const halfPressure = ARMS.some((arm) => (draft[`bp${arm}Systolic`].trim() === "") !== (draft[`bp${arm}Diastolic`].trim() === ""));

	const save = useMutation({
		mutationFn: () =>
			api<VitalSigns>(`/patients/${patientId}/vitals${existing ? `/${existing.id}` : ""}`, {
				method: existing ? "PUT" : "POST",
				body: JSON.stringify({
					...Object.fromEntries((Object.keys(MEASURES) as Measure[]).map((m) => [m, toNumber(draft[m])])),
					bloodGroup: draft.bloodGroup === NONE ? null : draft.bloodGroup,
					note: draft.note.trim() || null,
					...(visit && { appointmentId: visit.id }),
				}),
			}),
		onSuccess: () => {
			toast.success(t(existing ? "updated" : "saved"));
			setDraft(empty());
			setShowErrors(false);
			void refresh();
			onSaved?.();
		},
		onError: (err) => toast.error(err instanceof Error ? err.message : t("saveError")),
	});

	const submit = (e: React.FormEvent) => {
		e.preventDefault();
		setShowErrors(true);
		if (!filled || invalid || halfPressure) return;
		save.mutate();
	};

	const field = (measure: Measure, label: string) => {
		const issue = showErrors || draft[measure] ? problem(measure, draft[measure]) : null;
		return (
			<label key={measure} className="grid content-start gap-1 text-sm">
				<span className="text-muted-foreground text-xs">{label}</span>
				<span className="relative">
					<Input
						inputMode="decimal"
						value={draft[measure]}
						onChange={(e) => set(measure, e.target.value)}
						aria-invalid={!!issue}
						className="pe-14 tabular-nums"
					/>
					<span className="text-muted-foreground pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 text-xs">
						{MEASURES[measure].unit}
					</span>
				</span>
				{issue && <span className="text-destructive text-xs">{t("range", issue)}</span>}
			</label>
		);
	};

	// The visit's measurement still loading: not an empty form that would add a second one.
	if (visit && vitals.isPending) return <Skeleton className="h-96 w-full rounded-xl" />;

	return (
		<form onSubmit={submit} noValidate className="grid gap-4">
			{existing && (
				// In the warning colour: these values are already saved, the button corrects them.
				<p className="border-warning/60 bg-warning/15 text-warning-strong dark:text-warning flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium">
					<IconHistory className="size-4 shrink-0" />
					{t("visitTaken", { time: format.clock(existing.measuredAt), name: existing.recordedBy ?? "—" })}
				</p>
			)}
			{SECTIONS.map(({ key, measures }) => {
				const Icon = ICONS[key];
				return (
					// Two-layer card: the group's name in the grey frame (a floated legend
					// leaves the border alone), its fields on the white sheet.
					<fieldset key={key} className={FRAME}>
						<legend className={cn(FRAME_HEADER, "float-start w-full justify-start gap-2 text-sm font-medium")}>
							<Icon className="text-muted-foreground size-4" /> {t(`groups.${key}`)}
						</legend>
						<div className={cn(SHEET, "clear-both grid gap-3 p-4 sm:grid-cols-3")}>
							{key === "cardio" &&
								ARMS.map((arm) => (
									<div key={arm} className="grid content-start gap-1 text-sm sm:col-span-3">
										<span className="text-muted-foreground text-xs">{t(`bp${arm}`)}</span>
										<div className="grid grid-cols-2 gap-3 sm:max-w-sm">
											{field(`bp${arm}Systolic`, t("systolic"))}
											{field(`bp${arm}Diastolic`, t("diastolic"))}
										</div>
									</div>
								))}
							{measures.map((m) => field(m, t(`fields.${m}`)))}
							{key === "general" && (
								<>
									<div className="grid content-start gap-1 text-sm">
										<span className="text-muted-foreground text-xs">{t("fields.bmi")}</span>
										<p className="bg-muted/60 flex h-9 items-center gap-2 rounded-lg border px-2.5 tabular-nums">
											{bmi ?? <EmptyValue kind="notComputed" />}
											{bmi != null && <span className="text-muted-foreground text-xs">{t(`bmiCategory.${bmiCategory(bmi)}`)}</span>}
										</p>
										<span className="text-muted-foreground text-xs">{t("bmiAuto")}</span>
									</div>
									<label className="grid content-start gap-1 text-sm">
										<span className="text-muted-foreground text-xs">{t("fields.bloodGroup")}</span>
										<Select value={draft.bloodGroup} onValueChange={(v) => set("bloodGroup", v)}>
											<SelectTrigger className="w-full data-[size=default]:h-9">
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value={NONE}>{t("noBloodGroup")}</SelectItem>
												{BLOOD_GROUPS.map((g) => (
													<SelectItem key={g} value={g} dir="ltr">
														{g}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									</label>
								</>
							)}
						</div>
					</fieldset>
				);
			})}

			<label className="grid content-start gap-1 text-sm">
				<span className="text-muted-foreground text-xs">{t("note")}</span>
				<Textarea rows={2} maxLength={500} value={draft.note} placeholder={t("notePlaceholder")} onChange={(e) => set("note", e.target.value)} />
			</label>

			{showErrors && (!filled || halfPressure) && (
				<p role="alert" className="text-destructive text-sm">
					{!filled ? t("emptyForm") : t("halfPressure")}
				</p>
			)}
			<div className="flex justify-end">
				<Button type="submit" disabled={save.isPending}>
					{save.isPending && <IconSpinner className="animate-spin" />} {t(existing ? "update" : "save")}
				</Button>
			</div>
		</form>
	);
}

/** The patient sheet's Constantes: what was measured, the latest first (taken from the waiting room). */
export function VitalsTab({ patientId }: { patientId: string }) {
	const t = useTranslations("patients.vitals");
	const format = useFormat();
	const vitals = useQuery({
		queryKey: vitalsKey(patientId),
		queryFn: () => api<VitalSigns[]>(`/patients/${patientId}/vitals`),
	});
	const list = vitals.data ?? [];

	if (vitals.isPending)
		return (
			<div className="grid gap-2">
				{[0, 1].map((i) => (
					<Skeleton key={i} className="h-16 w-full rounded-xl" />
				))}
			</div>
		);
	if (vitals.isError) return <p className="text-destructive text-sm">{t("loadError")}</p>;
	if (list.length === 0)
		return (
			<div className="bg-muted/40 grid justify-items-center gap-1 rounded-xl px-6 py-10 text-center">
				<IconHeartPulse className="text-muted-foreground size-5" />
				<p className="text-sm font-medium">{t("historyEmpty")}</p>
				<p className="text-muted-foreground max-w-sm text-xs">{t("historyHint")}</p>
			</div>
		);
	return (
		<section className={FRAME}>
			<header className={cn(FRAME_HEADER, "justify-start gap-2")}>
				<IconHistory className="text-muted-foreground size-4" />
				<h3 className="text-sm font-medium">{t("historyTitle", { count: list.length })}</h3>
			</header>
			<ul className={cn(SHEET, "divide-y px-4")}>
				{list.map((v) => (
					<li key={v.id} className="grid gap-1.5 py-3">
						<p className="text-muted-foreground text-xs">
							<span className="text-foreground font-medium first-letter:uppercase">
								{format.date(v.measuredAt, { weekday: "long", day: "numeric", month: "long" })} · {format.clock(v.measuredAt)}
							</span>
							{v.recordedBy && ` · ${t("by", { name: v.recordedBy })}`}
						</p>
						<VitalsChips vitals={v} bmi={bmiFor(v, list)} />
						{v.note && <p className="text-muted-foreground text-xs italic">{v.note}</p>}
					</li>
				))}
			</ul>
		</section>
	);
}
