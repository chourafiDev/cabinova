"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconClose, IconPlus } from "@/components/icons";
import { ModelsManager, plainText } from "@/components/models-manager";
import { RichTextEditor } from "@/components/rich-text-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";
import { BLANKS, type CertificateModel, MODELS_KEY } from "@/lib/certificates";
import { type DocumentModel, type DocumentModelKind, documentModelsKey } from "@/lib/document-models";
import { LAB_MODELS_KEY, type LabRequestModel } from "@/lib/lab-requests";
import type { KnownMedication, PrescriptionItem } from "@/lib/prescriptions";
import { type MedicationPick, MedicationInput } from "@/app/(dossier)/dossier/[patientId]/_components/medication-input";
import { SettingsCard } from "../../_components/settings-card";

const KINDS = [{ key: "report" }, { key: "letter" }, { key: "lab" }, { key: "prescription" }, { key: "certificate" }] as const;
type Kind = (typeof KINDS)[number]["key"];

/**
 * Paramètres › Mes modèles: the doctor's own models, a tab per document.
 * Comptes rendus, lettres and certificats are texts with blanks filled in
 * with the patient when used; a bilan lists analyses; an ordonnance type is
 * lines and advice, added to the visit's ordonnance in one click.
 */
export function ModelsSettings() {
	const t = useTranslations("settings.models");
	const [kind, setKind] = useState<Kind>("report");

	return (
		// As the sections' row above: underlined tabs, the kind's models in the card below.
		<Tabs value={kind} onValueChange={(v) => setKind(v as Kind)} className="gap-4">
			<TabsList
				variant="line"
				className="w-full max-w-full justify-start overflow-x-auto border-b [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
			>
				{KINDS.map(({ key }) => (
					<TabsTrigger key={key} value={key} className="flex-none px-2.5 focus-visible:ring-0 focus-visible:ring-offset-0">
						{t(`kinds.${key}`)}
					</TabsTrigger>
				))}
			</TabsList>
			<SettingsCard title={t(`kinds.${kind}`)} description={t("description")}>
				<TabsContent value="report">
					<TextModels kind="report" />
				</TabsContent>
				<TabsContent value="letter">
					<TextModels kind="letter" />
				</TabsContent>
				<TabsContent value="lab">
					<ModelsManager<LabRequestModel, string>
						ns="dossier.labRequest.modelsSheet"
						queryKey={LAB_MODELS_KEY}
						url="/lab-request-models"
						toDraft={(m) => m?.body ?? "<ul><li></li></ul>"}
						toPayload={(body) => ({ body })}
						preview={(m) => plainText(m.body)}
						Editor={LabEditor}
					/>
				</TabsContent>
				<TabsContent value="prescription">
					<ModelsManager<DocumentModel, PrescriptionDraft>
						ns="settings.models.prescription"
						queryKey={documentModelsKey("prescription")}
						url="/document-models"
						create={{ kind: "prescription" }}
						toDraft={(m) => ({ items: (m?.items.length ? m.items : [{}]).map(line), notes: m?.notes ?? "" })}
						toPayload={(d) => ({
							items: d.items.filter((i) => i.medication.trim()).map(({ medication, posology, duration, ammpsId, customMedicationId }) => ({ medication, posology, duration, ammpsId, customMedicationId })),
							notes: d.notes.trim() || null,
						})}
						preview={(m) => m.items.map((i) => i.medication).join(" · ")}
						Editor={PrescriptionModelEditor}
					/>
				</TabsContent>
				<TabsContent value="certificate">
					<ModelsManager<CertificateModel, string>
						ns="dossier.certificate.modelsSheet"
						queryKey={MODELS_KEY}
						url="/certificate-models"
						toDraft={(m) => m?.body ?? ""}
						toPayload={(body) => ({ body })}
						preview={(m) => plainText(m.body)}
						Editor={CertificateEditor}
					/>
				</TabsContent>
			</SettingsCard>
		</Tabs>
	);
}

/** Lettres and comptes rendus: a text with the blanks a letter fills in. */
function TextModels({ kind }: { kind: Extract<DocumentModelKind, "letter" | "report"> }) {
	return (
		<ModelsManager<DocumentModel, string>
			ns={`settings.models.${kind}`}
			queryKey={documentModelsKey(kind)}
			url="/document-models"
			create={{ kind }}
			toDraft={(m) => m?.body ?? ""}
			toPayload={(body) => ({ body })}
			preview={(m) => plainText(m.body)}
			Editor={LetterEditor}
		/>
	);
}

/** The blanks a letter fills in (no dates of a period there). */
const LETTER_BLANKS = ["patient", "age", "cin", "date", "docteur"] as const;

function Blanks({ blanks }: { blanks: readonly string[] }) {
	const t = useTranslations("settings.models");
	return (
		<p className="text-muted-foreground text-xs">
			{t("blanks")}{" "}
			{blanks.map((b) => (
				<code key={b} className="bg-muted me-1 rounded px-1 font-mono text-[11px]" dir="ltr">
					{`{${b}}`}
				</code>
			))}
		</p>
	);
}

function LetterEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
	const t = useTranslations("settings.models");
	return (
		<div className="grid gap-1 text-sm">
			<span className="font-medium">{t("text")}</span>
			<RichTextEditor value={value} onChange={onChange} minHeight="min-h-64" />
			<Blanks blanks={LETTER_BLANKS} />
		</div>
	);
}

function CertificateEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
	const t = useTranslations("settings.models");
	return (
		<div className="grid gap-1 text-sm">
			<span className="font-medium">{t("text")}</span>
			<RichTextEditor value={value} onChange={onChange} />
			<Blanks blanks={BLANKS} />
		</div>
	);
}

function LabEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
	const t = useTranslations("dossier.labRequest.modelsSheet");
	return (
		<div className="grid gap-1 text-sm">
			<span className="font-medium">{t("text")}</span>
			<RichTextEditor value={value} onChange={onChange} minHeight="min-h-40" />
			<p className="text-muted-foreground text-xs">{t("textHint")}</p>
		</div>
	);
}

// ── Ordonnance type ──────────────────────────────────────────────────────

/** A line being written, with a key of its own (lines move when one is removed). */
type Line = PrescriptionItem & { key: number };
type PrescriptionDraft = { items: Line[]; notes: string };

let nextLine = 0;
const line = (from: Partial<PrescriptionItem> = {}): Line => ({
	medication: "",
	posology: null,
	duration: null,
	ammpsId: null,
	customMedicationId: null,
	...from,
	key: nextLine++,
});

/** Its lines (medicine as on the ordonnance, posology, duration) and the advice under them. */
function PrescriptionModelEditor({ value, onChange }: { value: PrescriptionDraft; onChange: (v: PrescriptionDraft) => void }) {
	const t = useTranslations("settings.models.prescription");
	const rx = useTranslations("dossier.prescription");
	const queryClient = useQueryClient();
	const known = useQuery({ queryKey: ["prescription-medications"], queryFn: () => api<KnownMedication[]>("/prescriptions/medications") });

	const setLine = (index: number, patch: Partial<PrescriptionItem>) =>
		onChange({ ...value, items: value.items.map((i, n) => (n === index ? { ...i, ...patch } : i)) });

	/** A suggestion fills the line (with its usual posology); a typed name joins the doctor's medicines. */
	const pick = async (index: number, p: MedicationPick) => {
		const current = value.items[index];
		if (p.kind === "suggestion") {
			const s = p.suggestion;
			setLine(index, {
				medication: s.label,
				ammpsId: s.ammpsId,
				customMedicationId: s.customMedicationId,
				posology: current.posology || s.defaultPosology || null,
				duration: current.duration || s.defaultDuration || null,
			});
		} else if (p.kind === "past") {
			const m = p.medication;
			setLine(index, {
				medication: m.medication,
				ammpsId: m.ammpsId ?? null,
				customMedicationId: m.customMedicationId ?? null,
				posology: current.posology || m.posology || null,
				duration: current.duration || m.duration || null,
			});
		} else {
			try {
				const created = await api<{ id: string; name: string }>("/medications/custom", {
					method: "POST",
					body: JSON.stringify({ name: p.name }),
				});
				setLine(index, { medication: created.name, ammpsId: null, customMedicationId: created.id });
				void queryClient.invalidateQueries({ queryKey: ["medications-search"] });
			} catch (err) {
				toast.error(err instanceof Error ? err.message : rx("actionError"));
			}
		}
	};

	return (
		<div className="grid gap-3 text-sm">
			<div className="grid gap-1">
				<span className="font-medium">{t("lines")}</span>
				<ol className="bg-muted/30 grid gap-2 rounded-lg border p-2.5">
					{value.items.map((item, index) => (
						<li key={item.key} className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,1fr)_auto] sm:items-center">
							<MedicationInput
								id={`model-rx-${index}`}
								value={item.medication}
								known={known.data ?? []}
								placeholder={rx("placeholders.medication")}
								onChange={(medication) => setLine(index, { medication, ammpsId: null, customMedicationId: null })}
								onPick={(p) => void pick(index, p)}
							/>
							<Input
								value={item.posology ?? ""}
								placeholder={rx("placeholders.posology")}
								onChange={(e) => setLine(index, { posology: e.target.value || null })}
							/>
							<Input
								value={item.duration ?? ""}
								placeholder={rx("placeholders.duration")}
								onChange={(e) => setLine(index, { duration: e.target.value || null })}
							/>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								className="text-muted-foreground size-8 justify-self-end"
								aria-label={t("removeLine")}
								disabled={value.items.length === 1}
								onClick={() => onChange({ ...value, items: value.items.filter((_, n) => n !== index) })}
							>
								<IconClose />
							</Button>
						</li>
					))}
				</ol>
				<Button
					type="button"
					variant="outline"
					size="sm"
					className="w-fit"
					disabled={value.items.length >= 30}
					onClick={() => onChange({ ...value, items: [...value.items, line()] })}
				>
					<IconPlus /> {t("addLine")}
				</Button>
			</div>
			<label className="grid gap-1">
				<span className="font-medium">{t("notes")}</span>
				<Textarea value={value.notes} rows={3} maxLength={2000} placeholder={t("notesPlaceholder")} onChange={(e) => onChange({ ...value, notes: e.target.value })} />
			</label>
		</div>
	);
}
