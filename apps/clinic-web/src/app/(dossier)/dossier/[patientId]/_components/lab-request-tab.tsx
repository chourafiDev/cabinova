"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useId, useImperativeHandle, useRef, useState } from "react";
import { toast } from "sonner";
import {
	IconCheck,
	IconChevronsUpDown,
	IconClose,
	IconHistory,
	IconLab,
	IconPlus,
	IconPrinter,
	IconReset,
	IconSave,
	IconSettings,
	IconSpinner,
	IconUser,
	IconUsers,
} from "@/components/icons";
import { RichTextEditor } from "@/components/rich-text-editor";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api-client";
import {
	BUILT_IN_BILANS,
	type Companion,
	composeBody,
	joinLists,
	LAB_MODELS_KEY,
	type LabRequest,
	type LabRequestModel,
	labRequestsKey,
	type PickedBilan,
	pickedKey,
} from "@/lib/lab-requests";
import type { PatientFile } from "@/lib/patients";
import { hasText, RICH_TEXT } from "@/lib/rich-text";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { LabModelsSheet } from "./lab-request-models";
import { FoldedForm } from "./folded-form";
import { Card } from "./patient-aside";
import { PrintLink, usePrintDialog } from "@/components/print-dialog";

/** What « Terminer » and the history ask of one bilan form. */
type LabFormHandle = {
	/** Saves it (or its correction): false when it can't be (shown). */
	flush: () => Promise<boolean>;
	/** A past bilan as the start of this one (outside a visit). */
	reuse: (request: LabRequest) => void;
	/** Nothing picked or written yet (« Ajouter un autre » waits for it). */
	empty: () => boolean;
};

/** During a visit, « Terminer » saves the bilans the doctor added. */
export type LabRequestHandle = { flush: () => Promise<"none" | "saved" | "error"> };

/**
 * Bilan biologique tab. During a visit, « Ajouter un bilan » adds the
 * patient's and « Ajouter un bilan pour un accompagnant » one in a
 * companion's name; « Terminer » saves them all, printed from the summary
 * after. Outside a visit, one form saved and printed here. Below, the
 * patient's bilans.
 */
export function LabRequestTab({
	patient,
	appointmentId,
	handle,
	onUnsavedChange,
	only,
}: {
	patient: PatientFile;
	appointmentId: string | null;
	handle?: React.Ref<LabRequestHandle>;
	/** One side only: "patient" (Certificat / Bilan biologique tabs) or "companion" (Accompagnant tab). */
	only?: "patient" | "companion";
	/** Tells the dossier's tab bar whether a bilan is waiting to be saved (its dot). */
	onUnsavedChange?: (unsaved: boolean) => void;
}) {
	const t = useTranslations("dossier.labRequest");
	const withVisit = !!appointmentId && !!handle;
	const archived = patient.archivedAt !== null;
	const [drafts, setDrafts] = useState<{ id: number; companion: boolean; from?: LabRequest }[]>([]);
	const nextDraft = useRef(0);
	const forms = useRef(new Map<number, LabFormHandle>());
	// The one being written; the others fold to a line (no long scroll).
	const [openId, setOpenId] = useState<number | null>(null);
	const shownId = drafts.some((d) => d.id === openId) ? openId : (drafts.at(-1)?.id ?? null);
	const single = useRef<LabFormHandle>(null);
	const [singleUnsaved, setSingleUnsaved] = useState(false);

	const unsaved = withVisit ? drafts.length > 0 : singleUnsaved;
	useEffect(() => onUnsavedChange?.(unsaved), [unsaved, onUnsavedChange]);
	useImperativeHandle(handle, () => ({
		flush: async () => {
			if (drafts.length === 0) return "none";
			for (const { id } of drafts) {
				if (!(await forms.current.get(id)?.flush())) {
					setOpenId(id); // open where it stopped
					return "error";
				}
			}
			return "saved";
		},
	}));
	const hasPatient = drafts.some((d) => !d.companion);
	// One for the accompagnant per visit, as for the patient.
	const hasCompanion = drafts.some((d) => d.companion);
	const forPatient = only !== "companion";
	const forCompanion = only !== "patient";
	const add = (companion: boolean, from?: LabRequest) => {
		// The accompagnant: one per visit; the patient: as many as needed.
		if (companion && hasCompanion) {
			toast.error(t("companionAlready"));
			return;
		}
		// Another one for the patient once the last is filled, not a pile of empty forms.
		const last = drafts.findLast((d) => d.companion === companion);
		if (!from && last && forms.current.get(last.id)?.empty()) {
			toast.error(t("fillFirst"));
			return;
		}
		const id = nextDraft.current++;
		setDrafts((d) => [...d, { id, companion, from }]);
		setOpenId(id);
	};

	return (
		<div className="grid gap-4">
			{!withVisit ? (
				<LabRequestForm
					handle={single}
					patient={patient}
					appointmentId={appointmentId}
					withVisit={false}
					title={only === "companion" ? t("titleCompanion") : t("title")}
					forWhom={only}
					onUnsavedChange={setSingleUnsaved}
				/>
			) : drafts.length === 0 ? (
				<Card icon={IconLab} title={t("title")}>
					<div className="flex flex-col items-center gap-3 py-8 text-center">
						<p className="text-muted-foreground text-sm">{t("noneForVisit")}</p>
						<div className="flex flex-wrap justify-center gap-2">
							{forPatient && (
								<Button type="button" variant="highlight" onClick={() => add(false)} disabled={archived}>
									<IconPlus /> {t("add")}
								</Button>
							)}
							{forCompanion && (
								<Button type="button" variant="highlight" onClick={() => add(true)} disabled={archived}>
									<IconUsers /> {t("addForCompanion")}
								</Button>
							)}
						</div>
					</div>
				</Card>
			) : (
				<>
					{drafts.map(({ id, companion, from }, index) => (
						<LabRequestForm
							key={id}
							handle={(h) => {
								if (h) forms.current.set(id, h);
								else forms.current.delete(id);
							}}
							patient={patient}
							appointmentId={appointmentId}
							withVisit
							from={from}
							title={
								companion
									? t("titleCompanion")
									: t("titleFor", {
											// The second one on: numbered, to tell them apart.
											patient: `${patient.firstName} ${patient.lastName}`,
											n: drafts.slice(0, index + 1).filter((d) => !d.companion).length,
										})
							}
							forWhom={companion ? "companion" : "patient"}
							onRemove={() => setDrafts((d) => d.filter((x) => x.id !== id))}
							folded={id !== shownId}
							onOpen={() => setOpenId(id)}
						/>
					))}
					<div className="flex flex-wrap gap-2">
						{forPatient && (
							<Button type="button" variant="highlight" onClick={() => add(false)}>
								<IconPlus /> {hasPatient ? t("addAnother") : t("add")}
							</Button>
						)}
						{forCompanion && !hasCompanion && (
							<Button type="button" variant="highlight" onClick={() => add(true)}>
								<IconUsers /> {t("addForCompanion")}
							</Button>
						)}
					</div>
				</>
			)}
			<LabRequestHistory
				patientId={patient.id}
				only={only}
				onReuse={(r) => {
					// During a visit: a new bilan from it, for the same person.
					if (withVisit) add(!!r.companion, r);
					else single.current?.reuse(r);
					window.scrollTo({ top: 0, behavior: "smooth" });
				}}
			/>
		</div>
	);
}

/**
 * One bilan: the doctor picks one or more bilans (Cabinova's or their own),
 * the text follows the choice until edited by hand; saved (and corrected) for
 * the patient or a companion.
 */
function LabRequestForm({
	patient,
	appointmentId,
	withVisit,
	title,
	handle,
	forWhom,
	from,
	onRemove,
	onUnsavedChange,
	folded,
	onOpen,
}: {
	patient: PatientFile;
	appointmentId: string | null;
	/** Saved by « Terminer » (no buttons of its own). */
	withVisit: boolean;
	title: string;
	handle?: React.Ref<LabFormHandle>;
	/** During a visit, who it is for is set (no « Pour » choice). */
	forWhom?: "patient" | "companion";
	/** Renewed from a past bilan. */
	from?: LabRequest;
	onRemove?: () => void;
	onUnsavedChange?: (unsaved: boolean) => void;
	/** Another form of the visit is open: this one folds to a line. */
	folded?: boolean;
	onOpen?: () => void;
}) {
	const t = useTranslations("dossier.labRequest");
	const uid = useId();
	const queryClient = useQueryClient();
	const openPrint = usePrintDialog();
	const [picked, setPicked] = useState<PickedBilan[]>([]);
	// Edited by hand: the choice no longer rewrites the text (a new pick is added at the end).
	const [edited, setEdited] = useState(!!from);
	const [text, setText] = useState(from?.body ?? "");
	// For someone with the patient (a spouse, a parent…) instead of the patient.
	const [forCompanion, setForCompanion] = useState(forWhom === "companion");
	const [companionName, setCompanionName] = useState(from?.companion?.name ?? "");
	// The bilan saved from this form, its text and who it was for then: saving again corrects it.
	const [saved, setSaved] = useState<{ id: string; body: string; companion: string } | null>(null);
	const [busy, setBusy] = useState<"save" | "print" | null>(null);
	const [managing, setManaging] = useState(false);

	const models = useQuery({ queryKey: LAB_MODELS_KEY, queryFn: () => api<LabRequestModel[]>("/lab-request-models") });
	const body = edited ? text : composeBody(picked);
	const companion: Companion | null =
		forCompanion && companionName.trim() ? { name: companionName.trim() } : null;
	const companionKey = JSON.stringify(companion);
	const dirty = !saved || saved.body !== body || saved.companion !== companionKey;
	const archived = patient.archivedAt !== null;
	// Written but not saved (or changed since): the tab shows a dot.
	const unsaved = hasText(body) && dirty;
	useEffect(() => onUnsavedChange?.(unsaved), [unsaved, onUnsavedChange]);

	const toggle = (item: PickedBilan) => {
		const key = pickedKey(item);
		const removing = picked.some((p) => pickedKey(p) === key);
		setPicked((list) => (removing ? list.filter((p) => pickedKey(p) !== key) : [...list, item]));
		// Text written by hand: a new bilan goes at the end; a removed one is left to the doctor.
		if (edited && !removing) setText((current) => joinLists(current + composeBody([item])));
	};

	/** Saves (or corrects) the bilan; its id, or null when it couldn't be. */
	const save = async (): Promise<string | null> => {
		if (!hasText(body)) {
			toast.error(t("empty"));
			return null;
		}
		if (forCompanion && !companion) {
			toast.error(t("companionNameMissing"));
			return null;
		}
		if (saved && !dirty) return saved.id;
		const who = { companionName: companion?.name ?? null };
		const request = await api<LabRequest>(saved ? `/lab-requests/${saved.id}` : "/lab-requests", {
			method: saved ? "PUT" : "POST",
			body: JSON.stringify(saved ? { body, ...who } : { patientId: patient.id, appointmentId, body, ...who }),
		});
		setSaved({ id: request.id, body, companion: companionKey });
		void queryClient.invalidateQueries({ queryKey: labRequestsKey(patient.id) });
		return request.id;
	};

	const run = async (kind: "save" | "print") => {
		setBusy(kind);
		try {
			const id = await save();
			if (!id) return;
			if (kind === "print") openPrint(`/bilans/${id}`);
			else toast.success(t("saved"));
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("saveError"));
		} finally {
			setBusy(null);
		}
	};

	/** A blank form for another bilan. */
	const reset = () => {
		setPicked([]);
		setEdited(false);
		setText("");
		setSaved(null);
		setForCompanion(false);
		setCompanionName("");
	};

	useImperativeHandle(handle, () => ({
		empty: () => !hasText(body),
		flush: async () => {
			try {
				return (await save()) !== null;
			} catch (err) {
				toast.error(err instanceof Error ? err.message : t("saveError"));
				return false;
			}
		},
		reuse: (request) => {
			setPicked([]);
			setText(request.body);
			setEdited(true);
			setSaved(null);
			// Renewed for the same person.
			setForCompanion(!!request.companion);
			setCompanionName(request.companion?.name ?? "");
		},
	}));

	return (
		<>
			{/* Folded once another is opened: one line, the form kept mounted (« Terminer » delivers it). */}
			{folded && (
				<FoldedForm
					icon={IconLab}
					title={title}
					body={body}
					onOpen={() => onOpen?.()}
					remove={
						onRemove && (
							<Button type="button" variant="ghost" size="sm" className="h-7 font-normal" onClick={onRemove}>
								<IconClose /> {t("removeForm")}
							</Button>
						)
					}
				/>
			)}
			<div className={folded ? "hidden" : "contents"}>
				<Card
					icon={IconLab}
					title={title}
					aside={
						withVisit
							? onRemove && (
									<Button type="button" variant="ghost" size="sm" className="h-7 font-normal" onClick={onRemove}>
										<IconClose /> {t("removeForm")}
									</Button>
								)
							: saved && (
									<Button type="button" variant="ghost" size="sm" className="h-7 font-normal" onClick={reset}>
										<IconPlus /> {t("new")}
									</Button>
								)
					}
				>
					<div className="grid gap-3">
						{!forWhom && (
						<div className="flex flex-wrap items-center gap-2">
							<span id={`${uid}-for`} className="text-muted-foreground text-sm">
								{t("for")}
							</span>
							<Segmented
								labelledBy={`${uid}-for`}
								value={forCompanion ? "companion" : "patient"}
								onChange={(v) => setForCompanion(v === "companion")}
								options={[
									{
										value: "patient",
										label: (
											<>
												<IconUser className="size-3.5" />
												<span className="max-w-40 truncate">
													{patient.firstName} {patient.lastName}
												</span>
											</>
										),
									},
									{
										value: "companion",
										label: (
											<>
												<IconUsers className="size-3.5" /> {t("companion")}
											</>
										),
									},
								]}
							/>
						</div>
						)}
						{forCompanion && (
							<div className="bg-muted/40 flex flex-wrap items-center gap-2 rounded-lg border p-2">
								<Input
									value={companionName}
									onChange={(e) => setCompanionName(e.target.value)}
									maxLength={120}
									placeholder={t("companionName")}
									aria-label={t("companionName")}
									autoFocus
									className="bg-background h-9 min-w-56 flex-1"
								/>
								<p className="text-muted-foreground basis-full ps-1 text-xs">
									{t("companionHint", { patient: `${patient.firstName} ${patient.lastName}` })}
								</p>
							</div>
						)}
						<div className="flex flex-wrap items-center gap-2">
							<BilanPicker picked={picked} models={models.data ?? []} onToggle={toggle} />
							<Button type="button" variant="ghost" size="sm" className="h-9 font-normal" onClick={() => setManaging(true)}>
								<IconSettings /> {t("manage")}
							</Button> 
						</div>

						{picked.length > 0 && (
							<ul className="flex flex-wrap gap-1.5" aria-label={t("picked")}>
								{picked.map((p) => (
									<li
										key={pickedKey(p)}
										className="border-primary/30 bg-primary/10 text-primary flex items-center gap-1 rounded-md border py-0.5 ps-2 pe-0.5 text-xs"
									>
										{p.kind === "builtIn" ? p.bilan.name : p.model.name}
										<button
											type="button"
											onClick={() => toggle(p)}
											aria-label={t("remove", { name: p.kind === "builtIn" ? p.bilan.name : p.model.name })}
											className="hover:bg-primary/15 rounded p-0.5"
										>
											<IconClose className="size-3" />
										</button>
									</li>
								))}
							</ul>
						)}

						<RichTextEditor
							id={`${uid}-text`}
							value={body}
							onChange={(html) => {
								setText(html);
								setEdited(true);
							}}
							minHeight="min-h-48"
						/>
						{edited && picked.length > 0 && (
							<button
								type="button"
								onClick={() => setEdited(false)}
								className="text-muted-foreground hover:text-foreground flex w-fit items-center gap-1 text-xs"
							>
								<IconReset className="size-3" /> {t("reapply")}
							</button>
						)}

						{withVisit ? (
							<p className="text-muted-foreground border-t pt-4 text-xs">{t("savedWithFinish")}</p>
						) : (
							<div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
								<p className="text-muted-foreground text-xs">
									{saved ? (dirty ? t("unsaved") : t("savedHint")) : t("hint")}
								</p>
								<div className="flex gap-2">
									<Button
										type="button"
										variant="outline"
										onClick={() => void run("save")}
										disabled={!!busy || archived || (!!saved && !dirty)}
									>
										{busy === "save" ? <IconSpinner className="animate-spin" /> : <IconSave />} {t("save")}
									</Button>
									<Button type="button" onClick={() => void run("print")} disabled={!!busy || archived}>
										{busy === "print" ? <IconSpinner className="animate-spin" /> : <IconPrinter />} {t("print")}
									</Button>
								</div>
							</div>
						)}
					</div>
				</Card>
			</div>
			<LabModelsSheet open={managing} onOpenChange={setManaging} />
		</>
	);
}

/** A small choice of two, like the checkout's Mutuelle Oui / Non (also the certificate's Pour). */
export function Segmented({
	value,
	onChange,
	options,
	labelledBy,
}: {
	value: string;
	onChange: (value: string) => void;
	options: { value: string; label: React.ReactNode }[];
	labelledBy: string;
}) {
	return (
		<div
			role="radiogroup"
			aria-labelledby={labelledBy}
			className="bg-muted flex w-fit max-w-full rounded-lg p-0.5 text-sm"
		>
			{options.map((o) => (
				<button
					key={o.value}
					type="button"
					role="radio"
					aria-checked={value === o.value}
					onClick={() => onChange(o.value)}
					className={cn(
						"flex min-w-0 items-center gap-1.5 rounded-md px-3 py-1 transition-colors",
						value === o.value ? "bg-background text-foreground font-medium shadow-sm" : "text-muted-foreground hover:text-foreground",
					)}
				>
					{o.label}
				</button>
			))}
		</div>
	);
}

/** Cabinova's bilans and the doctor's own, several at once; searched by name or other words. */
function BilanPicker({
	picked,
	models,
	onToggle,
}: {
	picked: PickedBilan[];
	models: LabRequestModel[];
	onToggle: (item: PickedBilan) => void;
}) {
	const t = useTranslations("dossier.labRequest");
	const [open, setOpen] = useState(false);
	const chosen = new Set(picked.map(pickedKey));

	const item = (key: string, name: string, onSelect: () => void, keywords?: string[]) => (
		<CommandItem key={key} value={key} keywords={[name, ...(keywords ?? [])]} onSelect={onSelect}>
			<span
				className={cn(
					"flex size-4 shrink-0 items-center justify-center rounded border",
					chosen.has(key) ? "border-primary bg-primary text-primary-foreground" : "border-input",
				)}
			>
				{chosen.has(key) && <IconCheck className="size-3" />}
			</span>
			<span className="min-w-0 flex-1 truncate">{name}</span>
		</CommandItem>
	);

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button
					type="button"
					variant="outline"
					role="combobox"
					aria-expanded={open}
					className="h-9 min-w-64 flex-1 justify-between font-normal sm:flex-none"
				>
					<span className={cn("truncate", !picked.length && "text-muted-foreground")}>
						{picked.length ? t("pickedCount", { count: picked.length }) : t("choose")}
					</span>
					<IconChevronsUpDown className="size-4 shrink-0 opacity-50" />
				</Button>
			</PopoverTrigger>
			<PopoverContent className="w-80 p-0" align="start">
				<Command>
					<CommandInput placeholder={t("search")} />
					<CommandList className="max-h-80">
						<CommandEmpty>{t("noMatch")}</CommandEmpty>
						{models.length > 0 && (
							<CommandGroup heading={t("mine")}>
								{models.map((m) => item(m.id, m.name, () => onToggle({ kind: "mine", model: m })))}
							</CommandGroup>
						)}
						<CommandGroup heading={t("builtIn")}>
							{BUILT_IN_BILANS.map((b) =>
								item(b.key, b.name, () => onToggle({ kind: "builtIn", bilan: b }), [
									b.keywords ?? "",
									...(b.analyses ?? []),
								]),
							)}
						</CommandGroup>
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	);
}

/** The patient's bilans: reprint, or start a new one from it. */
function LabRequestHistory({
	patientId,
	only,
	onReuse,
}: {
	patientId: string;
	only?: "patient" | "companion";
	onReuse: (request: LabRequest) => void;
}) {
	const t = useTranslations("dossier.labRequest");
	const format = useFormat();
	const history = useQuery({
		queryKey: labRequestsKey(patientId),
		queryFn: () => api<LabRequest[]>(`/lab-requests?patientId=${patientId}`),
		// This tab's side only: the patient's, or the accompagnants'.
		select: (all) => (only ? all.filter((r) => !!r.companion === (only === "companion")) : all),
	});

	return (
		<Card
			icon={IconHistory}
			title={t("history")}
			aside={
				!!history.data?.length && <span className="text-muted-foreground text-xs tabular-nums">{history.data.length}</span>
			}
		>
			{history.isPending ? (
				<Skeleton className="h-16" />
			) : history.isError ? (
				<p className="text-destructive text-sm">{t("loadError")}</p>
			) : !history.data.length ? (
				<p className="text-muted-foreground text-sm">{t("historyEmpty")}</p>
			) : (
				<ul className="grid gap-3">
					{history.data.map((r) => (
						<li key={r.id} className="rounded-lg border">
							<div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
								<p className="min-w-0 flex-1 truncate text-sm font-medium first-letter:uppercase">
									{format.date(r.createdAt, { weekday: "short", month: "short" })}
									{r.practitioner && <span className="text-muted-foreground font-normal"> · {r.practitioner}</span>}
								</p>
								{r.companion && (
									<span className="bg-highlight/10 text-highlight flex max-w-56 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium">
										<IconUsers className="size-3.5 shrink-0" />
										<span className="truncate">{t("forCompanion", { name: r.companion.name })}</span>
									</span>
								)}
								<Button type="button" variant="ghost" size="sm" className="h-7 font-normal" onClick={() => onReuse(r)}>
									<IconReset /> {t("reuse")}
								</Button>
								<Button asChild variant="outline" size="sm" className="h-7">
									<PrintLink href={`/bilans/${r.id}`}>
										<IconPrinter /> {t("reprint")}
									</PrintLink>
								</Button>
							</div>
							{/* Cleaned by the API (only the editor's formatting is kept). */}
							<div
								className={cn("line-clamp-4 px-3 py-2 text-sm", RICH_TEXT)}
								dangerouslySetInnerHTML={{ __html: r.body }}
							/>
						</li>
					))}
				</ul>
			)}
		</Card>
	);
}
