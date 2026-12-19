"use client";

import { cn } from "@/lib/utils";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { toast } from "sonner";
import {
	IconChevronsUpDown,
	IconEdit,
	IconHistory,
	IconPill,
	IconPlus,
	IconPrinter,
	IconReset,
	IconWarning,
} from "@/components/icons";
import { RichTextEditor } from "@/components/rich-text-editor";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";
import { type DocumentModel, documentModelsKey } from "@/lib/document-models";
import { CUSTOM_MEDICATIONS_KEY, MEDICATION_OVERRIDES_KEY, type RenewalWarning } from "@/lib/medications";
import {
	ADVICE_HEADING,
	composePrescription,
	type ItemDraft,
	type KnownMedication,
	newItem,
	type PastPrescription,
	type Prescription,
	type PrescriptionItem,
	prescriptionLine,
	toItems,
} from "@/lib/prescriptions";
import { hasText } from "@/lib/rich-text";
import { useFormat } from "@/lib/use-format";
import { type MedicationPick, MedicationInput } from "./medication-input";
import type { SaveState } from "./save-status";
import type { WorkspaceHandle } from "./consultation-workspace";
import { usePrintDialog } from "@/components/print-dialog";

/** What the dossier can do with the ordonnance being written. */
export type PrescriptionHandle = WorkspaceHandle & { renew: () => void };

const AUTOSAVE_MS = 800;
const MEDICATIONS_KEY = ["prescription-medications"] as const;

/** `body`: the ordonnance as the doctor reworded it in the editor; null while it follows the lines. */
type Draft = { items: ItemDraft[]; notes: string; body: string | null };

const toDraft = (p: Prescription | null): Draft => ({
	items: (p?.items ?? []).map((i) => newItem(i)),
	notes: p?.notes ?? "",
	body: p?.body ?? null,
});
/** What is compared and sent: the lines without their keys, and the reworded text if any. */
const toBody = (d: Draft) => ({
	items: toItems(d.items),
	notes: d.notes.trim() || null,
	body: d.body !== null && hasText(d.body) ? d.body : null,
});
/** One more medicine in a reworded text: before the advice if it is there, else at the end. */
function withLine(body: string, item: ItemDraft) {
	const advice = body.lastIndexOf(`<p><strong>${ADVICE_HEADING}</strong></p>`);
	// Numbered after the medications already in the text.
	const before = advice === -1 ? body : body.slice(0, advice);
	const line = prescriptionLine(toItems([item])[0], (before.match(/<li[\s>]/g)?.length ?? 0) + 1);
	return advice === -1 ? `${body}${line}` : `${body.slice(0, advice)}${line}${body.slice(advice)}`;
}

/** The text the editor shows while it follows the lines. */
const composed = (d: Draft) => composePrescription(toItems(d.items), d.notes.trim() || null);

/**
 * Today's ordonnance: one form (medicine, posology, duration) that adds a
 * line and clears for the next one; the lines below, to edit or remove. Picked
 * from the AMMPS list, the doctor's own medicines or what they prescribed
 * before (their usual posology filled in), last visit's ordonnance renewed
 * in one click — with a warning on what has been withdrawn since. Saved as the doctor types, printed on the
 * cabinet's letterhead.
 */
export function PrescriptionEditor({
	ref,
	appointmentId,
	prescription,
	previous,
	onSaveState,
}: {
	ref: React.Ref<PrescriptionHandle>;
	appointmentId: string;
	prescription: Prescription | null;
	/** The patient's last ordonnance from another visit, to renew. */
	previous: PastPrescription | undefined;
	onSaveState: (state: SaveState) => void;
}) {
	const t = useTranslations("dossier.prescription");
	const fmt = useFormat();
	const queryClient = useQueryClient();
	const openPrint = usePrintDialog();
	const [draft, setDraft] = useState<Draft>(() => toDraft(prescription));
	// The one form: the medicine being written.
	const [entry, setEntry] = useState<ItemDraft>(() => newItem());
	const [entryError, setEntryError] = useState(false);
	// Read by flush (the dossier's Terminer, printing) without waiting for a render.
	const entryRef = useRef(entry);
	useEffect(() => {
		entryRef.current = entry;
	}, [entry]);
	// The lines' text when the doctor started rewording it: once they differ, the editor says so.
	const [basis, setBasis] = useState<string | null>(() => (draft.body !== null ? composed(draft) : null));
	const saved = useRef(JSON.stringify(toBody(toDraft(prescription))));
	const latest = useRef(draft);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const inFlight = useRef<Promise<boolean> | null>(null);
	const known = useQuery({ queryKey: MEDICATIONS_KEY, queryFn: () => api<KnownMedication[]>("/prescriptions/medications") });

	const save = useCallback(async (): Promise<boolean> => {
		if (inFlight.current) await inFlight.current;
		const body = toBody(latest.current);
		const json = JSON.stringify(body);
		if (json === saved.current) return true;
		onSaveState({ status: "saving" });
		const request = api<Prescription>(`/prescriptions/visit/${appointmentId}`, {
			method: "PUT",
			body: JSON.stringify(body),
		})
			.then((result) => {
				saved.current = json;
				onSaveState({ status: "saved", at: result.updatedAt });
				queryClient.setQueryData(["prescription-visit", appointmentId], result);
				void queryClient.invalidateQueries({ queryKey: MEDICATIONS_KEY });
				return true;
			})
			.catch(() => {
				onSaveState({ status: "error" });
				return false;
			})
			.finally(() => {
				inFlight.current = null;
			});
		inFlight.current = request;
		return request;
	}, [appointmentId, onSaveState, queryClient]);

	/**
	 * The form's medicine joins the ordonnance (shown in the preview below),
	 * then the form is empty for the next. In a preview the doctor reworded,
	 * it is added at the end of the medicines too. False when no medicine is written.
	 */
	const commitEntry = useCallback(() => {
		const item = entryRef.current;
		if (!item.medication.trim()) return false;
		const current = latest.current;
		const value = {
			...current,
			items: [...current.items, item],
			body: current.body === null ? null : withLine(current.body, item),
		};
		latest.current = value;
		setDraft(value);
		// The reworded text now matches the lines again: no "lines changed" warning.
		if (value.body !== null) setBasis(composed(value));
		const empty = newItem();
		// Right away too: a second commit before the next render adds nothing.
		entryRef.current = empty;
		setEntry(empty);
		setEntryError(false);
		return true;
	}, []);

	const flush = useCallback(async () => {
		// A medicine still in the form isn't lost when the visit ends or prints.
		commitEntry();
		if (timer.current) clearTimeout(timer.current);
		timer.current = null;
		return save();
	}, [save, commitEntry]);

	const update = (next: (d: Draft) => Draft) => {
		const value = next(latest.current);
		latest.current = value;
		setDraft(value);
		if (timer.current) clearTimeout(timer.current);
		timer.current = setTimeout(() => void save(), AUTOSAVE_MS);
	};

	const setEntryField = (patch: Partial<ItemDraft>) => {
		setEntryError(false);
		setEntry((e) => ({ ...e, ...patch }));
	};

	const focusMedication = () => requestAnimationFrame(() => document.getElementById("rx-entry")?.focus());
	// Right away (the field is already there): what is typed next goes to the posology.
	const focusPosology = () => document.getElementById("rx-entry-posology")?.focus();

	/** The usual posology and duration of the medicine picked in the form (what it was filled with). */
	const pickedUsual = useRef({ posology: "", duration: "" });

	/**
	 * What the doctor wrote for a medicine becomes their usual posology and
	 * duration for it (Paramètres › Mes médicaments): the next pick fills them in.
	 * Only a medicine from the list or their own, only when it changed; best effort.
	 */
	const rememberUsual = (item: ItemDraft) => {
		const posology = item.posology.trim();
		const duration = item.duration.trim();
		const usual = pickedUsual.current;
		if (!posology && !duration) return;
		if (posology === usual.posology && duration === usual.duration) return;
		const body = JSON.stringify({
			...(posology && { defaultPosology: posology }),
			...(duration && { defaultDuration: duration }),
		});
		const request = item.ammpsId
			? api(`/medications/ammps/${item.ammpsId}/override`, { method: "PUT", body })
			: item.customMedicationId
				? api(`/medications/custom/${item.customMedicationId}`, { method: "PATCH", body })
				: null;
		void request
			?.then(() => {
				for (const key of [["medications-search"], MEDICATION_OVERRIDES_KEY, CUSTOM_MEDICATIONS_KEY])
					void queryClient.invalidateQueries({ queryKey: key });
			})
			.catch(() => undefined);
	};

	/** Enregistrer: the line is added, the form cleared, back to the medicine for the next one. */
	const addEntry = () => {
		const item = entryRef.current;
		if (item.medication.trim()) rememberUsual(item);
		pickedUsual.current = { posology: "", duration: "" };
		if (!commitEntry()) {
			setEntryError(true);
			focusMedication();
			return;
		}
		if (timer.current) clearTimeout(timer.current);
		timer.current = setTimeout(() => void save(), AUTOSAVE_MS);
		focusMedication();
	};

	/**
	 * Last visit's lines come after what's written (empty lines replaced).
	 * Lines whose medicine has been withdrawn since are kept, flagged: the
	 * doctor decides.
	 */
	const addLines = async (items: PrescriptionItem[], notes: string | null) => {
		let warnings: RenewalWarning[] = [];
		if (items.some((i) => i.ammpsId || i.customMedicationId)) {
			try {
				({ warnings } = await api<{ warnings: RenewalWarning[] }>("/medications/check-renewal", {
					method: "POST",
					// Only what the check reads (the API refuses other fields).
					body: JSON.stringify({
						items: items.map(({ medication, ammpsId, customMedicationId }) => ({
							medication,
							ammpsId: ammpsId ?? null,
							customMedicationId: customMedicationId ?? null,
						})),
					}),
				}));
			} catch {
				// Renewed without the check rather than not at all.
			}
		}
		const flagged = new Map(warnings.map((w) => [w.index, w.reason]));
		update((d) => ({
			...d,
			items: [
				...d.items.filter((i) => i.medication.trim()),
				...items.map((i, index) => ({ ...newItem(i), warning: flagged.get(index) })),
			],
			notes: d.notes.trim() ? d.notes : (notes ?? ""),
		}));
		if (warnings.length) toast.warning(t("renewWarnings", { count: warnings.length }), { duration: 8000 });
	};

	const renew = async () => {
		if (!previous) return;
		await addLines(previous.items, previous.notes);
		toast.success(t("renewed", { count: previous.items.length, date: fmt.date(previous.date) }));
	};

	/** An ordonnance type of the doctor's (Paramètres › Mes modèles): its lines after what's written. */
	const applyModel = async (model: DocumentModel) => {
		await addLines(model.items, model.notes);
		toast.success(t("modelAdded", { name: model.name, count: model.items.length }));
	};

	/** A suggestion picked in the form: its printed label, where it comes from, and the usual posology unless one is typed. */
	const pickMedication = async (pick: MedicationPick) => {
		const item = entryRef.current;
		if (pick.kind === "suggestion") {
			const s = pick.suggestion;
			pickedUsual.current = { posology: s.defaultPosology ?? "", duration: s.defaultDuration ?? "" };
			setEntryField({
				medication: s.label,
				ammpsId: s.ammpsId,
				customMedicationId: s.customMedicationId,
				warning: undefined,
				posology: item.posology || s.defaultPosology || "",
				duration: item.duration || s.defaultDuration || "",
			});
		} else if (pick.kind === "past") {
			const m = pick.medication;
			// A past line says nothing of the usual: what is saved becomes it.
			pickedUsual.current = { posology: "", duration: "" };
			setEntryField({
				medication: m.medication,
				ammpsId: m.ammpsId ?? null,
				customMedicationId: m.customMedicationId ?? null,
				warning: undefined,
				posology: item.posology || m.posology || "",
				duration: item.duration || m.duration || "",
			});
		} else {
			// A name typed by hand joins the doctor's own medicines, then fills the line.
			try {
				const created = await api<{ id: string; name: string }>("/medications/custom", {
					method: "POST",
					body: JSON.stringify({ name: pick.name }),
				});
				setEntryField({ medication: created.name, ammpsId: null, customMedicationId: created.id, warning: undefined });
				toast.success(t("created", { name: created.name }));
				void queryClient.invalidateQueries({ queryKey: ["medications-search"] });
			} catch (err) {
				toast.error(err instanceof Error ? err.message : t("actionError"));
			}
		}
		focusPosology();
	};

	// The dossier saves through it, and its header renews the last ordonnance with it.
	useImperativeHandle(ref, () => ({ flush, renew: () => void renew() }));

	const print = async () => {
		// The last keystrokes are saved before the print page reads them.
		if (!(await flush())) {
			toast.error(t("saveFirst"));
			return;
		}
		openPrint(`/ordonnances/${appointmentId}`);
	};

	// Leaving with unsaved lines: the browser asks first; in the app, they're still sent.
	useEffect(() => {
		const onUnload = (e: BeforeUnloadEvent) => {
			if (JSON.stringify(toBody(latest.current)) !== saved.current) e.preventDefault();
		};
		window.addEventListener("beforeunload", onUnload);
		return () => {
			window.removeEventListener("beforeunload", onUnload);
			if (timer.current) {
				clearTimeout(timer.current);
				void save();
			}
		};
	}, [save]);

	const filled = toItems(draft.items).length;
	const printable = filled > 0 || !!entry.medication.trim() || hasText(draft.body);
	const linesChanged = draft.body !== null && basis !== null && basis !== composed(draft);

	return (
		<section className={FRAME}>
			<header className={cn(FRAME_HEADER, "justify-start gap-2")}>
				<span className="bg-primary/10 text-primary flex size-6 items-center justify-center rounded-md">
					<IconPill className="size-3.5" />
				</span>
				<h2 className="text-sm font-medium">{t("title")}</h2>
				<div className="ms-auto flex flex-wrap items-center gap-2">
					<ModelPicker onPick={(m) => void applyModel(m)} />
					{previous && (
						<Button type="button" variant="outline" size="sm" onClick={() => void renew()}>
							<IconHistory /> {t("renew", { date: fmt.date(previous.date, { day: "numeric", month: "short" }) })}
						</Button>
					)}
					<Button type="button" size="sm" onClick={() => void print()} disabled={!printable}>
						<IconPrinter /> {t("print")}
					</Button>
				</div>
			</header>

			<div className={cn(SHEET, "grid gap-4 p-4")}>
				{/* The one form: Enregistrer adds the medicine below and clears it for the next. */}
				<div className="bg-muted/30 grid gap-2 rounded-lg border p-3">
					<MedicationInput
						id="rx-entry"
						value={entry.medication}
						known={known.data ?? []}
						placeholder={t("placeholders.medication")}
						// Edited by hand: the line no longer is the medicine it was picked as.
						onChange={(medication) => setEntryField({ medication, ammpsId: null, customMedicationId: null, warning: undefined })}
						onPick={(pick) => void pickMedication(pick)}
					/>
					{entryError && <p className="text-destructive text-xs">{t("medicationRequired")}</p>}
					<div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
						<Input
							id="rx-entry-posology"
							value={entry.posology}
							onChange={(e) => setEntryField({ posology: e.target.value })}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									document.getElementById("rx-entry-duration")?.focus();
								}
							}}
							placeholder={t("placeholders.posology")}
							aria-label={t("posology")}
							maxLength={300}
						/>
						<Input
							id="rx-entry-duration"
							value={entry.duration}
							onChange={(e) => setEntryField({ duration: e.target.value })}
							onKeyDown={(e) => {
								// Enter adds the medicine, like Enregistrer.
								if (e.key === "Enter") {
									e.preventDefault();
									addEntry();
								}
							}}
							placeholder={t("placeholders.duration")}
							aria-label={t("duration")}
							maxLength={100}
						/>
						<Button type="button" onClick={addEntry} disabled={draft.items.length >= 30}>
							<IconPlus /> {t("save")}
						</Button>
					</div>
				</div>

				<div className="grid gap-1.5">
					<label htmlFor="rx-notes" className="text-muted-foreground text-xs font-medium">
						{t("notes")}
					</label>
					<Textarea
						id="rx-notes"
						value={draft.notes}
						onChange={(e) => update((d) => ({ ...d, notes: e.target.value }))}
						placeholder={t("placeholders.notes")}
						maxLength={2000}
						className="field-sizing-content min-h-16 resize-none leading-relaxed"
					/>
				</div>

				{/* The whole ordonnance as it will be printed, free to reword before printing. */}
				<div className="grid gap-2 border-t pt-4">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="grid">
							<label htmlFor="rx-body" className="flex items-center gap-1.5 text-sm font-semibold">
								<IconEdit className="text-muted-foreground size-4" /> {t("editor.title")}
							</label>
							<p className="text-muted-foreground text-xs">
								{draft.body === null ? t("editor.hint") : t("editor.edited")}
							</p>
						</div>
						{draft.body !== null && (
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="h-7 font-normal"
								onClick={() => {
									setBasis(null);
									update((d) => ({ ...d, body: null }));
								}}
							>
								<IconReset /> {t("editor.regenerate")}
							</Button>
						)}
					</div>
					{linesChanged && (
						<p className="flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300">
							<IconWarning className="size-3.5 shrink-0" /> {t("editor.linesChanged")}
						</p>
					)}
					<RichTextEditor
						id="rx-body"
						value={draft.body ?? composed(draft)}
						onChange={(html) => {
							// The first change: what the lines said then, to notice later changes.
							if (draft.body === null) setBasis(composed(latest.current));
							update((d) => ({ ...d, body: html }));
						}}
						minHeight="min-h-40"
					/>
				</div>
			</div>
		</section>
	);
}

/** The doctor's ordonnances types (Paramètres › Mes modèles), searched by name; nothing shown when they have none. */
function ModelPicker({ onPick }: { onPick: (model: DocumentModel) => void }) {
	const t = useTranslations("dossier.prescription");
	const [open, setOpen] = useState(false);
	const models = useQuery({
		queryKey: documentModelsKey("prescription"),
		queryFn: () => api<DocumentModel[]>("/document-models?kind=prescription"),
	});
	if (!models.data?.length) return null;

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button type="button" variant="outline" size="sm" role="combobox" aria-expanded={open}>
					<IconPill /> {t("models")} <IconChevronsUpDown className="opacity-50" />
				</Button>
			</PopoverTrigger>
			<PopoverContent className="w-80 p-0" align="end">
				<Command>
					<CommandInput placeholder={t("modelSearch")} />
					<CommandList className="max-h-80">
						<CommandEmpty>{t("modelEmpty")}</CommandEmpty>
						<CommandGroup>
							{models.data.map((m) => (
								<CommandItem
									key={m.id}
									value={m.id}
									keywords={[m.name, ...m.items.map((i) => i.medication)]}
									onSelect={() => {
										onPick(m);
										setOpen(false);
									}}
								>
									<span className="grid min-w-0 flex-1">
										<span className="truncate">{m.name}</span>
										<span className="text-muted-foreground truncate text-xs">{m.items.map((i) => i.medication).join(" · ")}</span>
									</span>
								</CommandItem>
							))}
						</CommandGroup>
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	);
}
