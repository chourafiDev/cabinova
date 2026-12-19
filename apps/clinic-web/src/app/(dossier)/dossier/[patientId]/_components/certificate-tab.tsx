"use client";

import { Segmented } from "./lab-request-tab";
import { moroccoDay } from "@cabinova/morocco-time";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useId, useImperativeHandle, useRef, useState } from "react";
import { toast } from "sonner";
import { useCurrentUser } from "@/components/current-user";
import { DatePicker } from "@/components/date-picker";
import {
	IconBan,
	IconHistory,
	IconPlus,
	IconPrinter,
	IconReset,
	IconSearch,
	IconSettings,
	IconSignature,
	IconSpinner,
	IconUser,
	IconUsers,
} from "@/components/icons";
import { RichTextEditor } from "@/components/rich-text-editor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api-client";
import { blankCertificate, CATALOG, matches } from "@/lib/certificate-catalog";
import { fold } from "@/lib/format";
import {
	BUILT_IN,
	type Certificate,
	type CertificateKind,
	type CertificateModel,
	certificatesKey,
	fillBlanks,
	MODELS_KEY,
	periodDays,
	periodEnd,
} from "@/lib/certificates";
import type { PatientFile } from "@/lib/patients";
import { hasText } from "@/lib/rich-text";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { ModelsSheet } from "./certificate-models";
import { FoldedForm } from "./folded-form";
import { Card } from "./patient-aside";
import { PrintLink, usePrintDialog } from "@/components/print-dialog";

/** The model the text came from: one of Cabinova's, the doctor's own, or the library's. */
type Template = { key: string; body: string };

/**
 * During a visit, « Terminer » delivers the certificates the doctor added:
 * "none" (none added), "saved", or "error" (shown, the visit stays open).
 */
export type CertificateHandle = {
	flush: () => Promise<"none" | "saved" | "error">;
	/** Nothing written yet (one form: « Ajouter un autre » waits for it). */
	empty?: () => boolean;
};

/**
 * Certificat tab. During a visit, « Ajouter un certificat » adds one (and
 * « Ajouter un autre certificat » more: the patient's and the
 * accompagnant's, say); « Terminer » delivers them all, printed from the
 * summary after. Outside a visit, one form saved and printed here. Below,
 * the patient's certificates.
 */
export function CertificateTab({
	patient,
	appointmentId,
	handle,
	onUnsavedChange,
	only,
}: {
	patient: PatientFile;
	appointmentId: string | null;
	handle?: React.Ref<CertificateHandle>;
	/** One side only: "patient" (Certificat / Bilan biologique tabs) or "companion" (Accompagnant tab). */
	only?: "patient" | "companion";
	/** Certificates added and not delivered yet: the tab shows a dot. */
	onUnsavedChange?: (unsaved: boolean) => void;
}) {
	const t = useTranslations("dossier.certificate");
	const withVisit = !!appointmentId && !!handle;
	// The patient's certificate first; each accompagnant's added with its own button.
	const [drafts, setDrafts] = useState<{ id: number; companion: boolean }[]>([]);
	const nextDraft = useRef(0);
	const forms = useRef(new Map<number, CertificateHandle>());
	// The one being written; the others fold to a line (no long scroll).
	const [openId, setOpenId] = useState<number | null>(null);
	const shownId = drafts.some((d) => d.id === openId) ? openId : (drafts.at(-1)?.id ?? null);

	useEffect(() => onUnsavedChange?.(drafts.length > 0), [drafts.length, onUnsavedChange]);
	useImperativeHandle(handle, () => ({
		flush: async () => {
			if (drafts.length === 0) return "none";
			// One after the other: one delivered stays delivered if a later one stops.
			for (const { id } of drafts) {
				if ((await forms.current.get(id)?.flush()) === "error") {
					setOpenId(id); // open where it stopped
					return "error";
				}
			}
			return "saved";
		},
	}));
	const add = (companion: boolean) => {
		// Another one for the patient once the last is written, not a pile of empty forms.
		const last = drafts.findLast((d) => d.companion === companion);
		if (last && forms.current.get(last.id)?.empty?.()) {
			toast.error(t("fillFirst"));
			return;
		}
		const id = nextDraft.current++;
		setDrafts((d) => [...d, { id, companion }]);
		setOpenId(id);
	};
	const hasPatient = drafts.some((d) => !d.companion);
	// One for the accompagnant per visit, as for the patient.
	const hasCompanion = drafts.some((d) => d.companion);
	const forPatient = only !== "companion";
	const forCompanion = only !== "patient";

	return (
		<div className="grid gap-4">
			{!withVisit ? (
				<CertificateForm
					patient={patient}
					appointmentId={appointmentId}
					withVisit={false}
					title={only === "companion" ? t("titleCompanion") : t("title")}
					forWhom={only}
				/>
			) : drafts.length === 0 ? (
				<Card icon={IconSignature} title={t("title")}>
					<div className="flex flex-col items-center gap-3 py-8 text-center">
						<p className="text-muted-foreground text-sm">{t("noneForVisit")}</p>
						<div className="flex flex-wrap justify-center gap-2">
							{forPatient && (
								<Button type="button" variant="highlight" onClick={() => add(false)} disabled={patient.archivedAt !== null}>
									<IconPlus /> {t("add")}
								</Button>
							)}
							{forCompanion && (
								<Button type="button" variant="highlight" onClick={() => add(true)} disabled={patient.archivedAt !== null}>
									<IconUsers /> {t("addForCompanion")}
								</Button>
							)}
						</div>
					</div>
				</Card>
			) : (
				<>
					{drafts.map(({ id, companion }, index) => (
						<CertificateForm
							key={id}
							handle={(h) => {
								if (h) forms.current.set(id, h);
								else forms.current.delete(id);
							}}
							patient={patient}
							appointmentId={appointmentId}
							withVisit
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
						{/* The patient may need several (arrêt de travail, aptitude…): one more each time. */}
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
			<CertificateHistory patientId={patient.id} only={only} />
		</div>
	);
}

/**
 * One certificate for one day or a period, from a model whose blanks
 * (patient, dates, days…) follow the form until the doctor edits the text.
 */
function CertificateForm({
	patient,
	appointmentId,
	withVisit,
	title,
	handle,
	forWhom,
	onRemove,
	folded,
	onOpen,
}: {
	patient: PatientFile;
	appointmentId: string | null;
	/** Another form of the visit is open: this one folds to a line. */
	folded?: boolean;
	onOpen?: () => void;
	/** Delivered by « Terminer » (no buttons of its own). */
	withVisit: boolean;
	title: string;
	handle?: React.Ref<CertificateHandle>;
	/** During a visit, who it is for is set (no « Pour » choice). */
	forWhom?: "patient" | "companion";
	onRemove?: () => void;
}) {
	const t = useTranslations("dossier.certificate");
	const uid = useId();
	const user = useCurrentUser();
	const queryClient = useQueryClient();
	const openPrint = usePrintDialog();
	const today = moroccoDay();
	const [kind, setKind] = useState<CertificateKind>("period");
	const [startsOn, setStartsOn] = useState(today);
	const [endsOn, setEndsOn] = useState(periodEnd(today, 3));
	// Empty at first: the doctor picks a model (or a certificate by name) or writes.
	const [template, setTemplate] = useState<Template>({ key: "", body: "" });
	// Edited by hand: the dates no longer rewrite the text.
	const [edited, setEdited] = useState(false);
	const [text, setText] = useState("");
	const [saving, setSaving] = useState(false);
	const [managing, setManaging] = useState(false);
	// For someone with the patient (a parent, a spouse…): their name fills the text.
	const [forCompanion, setForCompanion] = useState(forWhom === "companion");
	const [companionName, setCompanionName] = useState("");
	const companion = forCompanion ? companionName.trim() || null : null;
	// The last certificate found by name, offered like a model.
	const [picked, setPicked] = useState<{ key: string; name: string; body: string } | null>(null);

	// Delivered by a « Terminer » that then stopped (price missing…): not twice.
	const delivered = useRef<{ id: string; payload: string } | null>(null);

	const models = useQuery({ queryKey: MODELS_KEY, queryFn: () => api<CertificateModel[]>("/certificate-models") });
	const body = edited ? text : fillBlanks(template.body, { patient, doctor: user.name, kind, startsOn, endsOn, companion });
	const days = periodDays(startsOn, endsOn);

	const use = (next: Template, nextKind?: CertificateKind) => {
		setTemplate(next);
		setEdited(false);
		if (nextKind) setKind(nextKind);
	};
	const changeKind = (next: CertificateKind) => {
		setKind(next);
		// Cabinova's model follows the kind until the doctor writes their own text.
		const builtIn = BUILT_IN.find((m) => m.kind === next);
		if (!edited && builtIn && BUILT_IN.some((m) => m.key === template.key)) setTemplate({ key: builtIn.key, body: builtIn.body });
	};

	const payload = () =>
		JSON.stringify({
			patientId: patient.id,
			appointmentId,
			kind,
			startsOn,
			endsOn: kind === "period" ? endsOn : null,
			body,
			companionName: companion,
		});

	useImperativeHandle(handle, () => ({
		empty: () => !hasText(body),
		flush: async () => {
			if (!hasText(body)) {
				toast.error(t("textMissing"));
				return "error";
			}
			if (kind === "period" && !days) {
				toast.error(t("datesError"));
				return "error";
			}
			if (forCompanion && !companion) {
				toast.error(t("companionNameMissing"));
				return "error";
			}
			const next = payload();
			if (delivered.current?.payload === next) return "saved";
			try {
				// Changed since a « Terminer » that stopped: the one given is replaced.
				if (delivered.current) await api(`/certificates/${delivered.current.id}/cancel`, { method: "POST" });
				delivered.current = null;
				const certificate = await api<Certificate>("/certificates", { method: "POST", body: next });
				delivered.current = { id: certificate.id, payload: next };
				void queryClient.invalidateQueries({ queryKey: certificatesKey(patient.id) });
				return "saved";
			} catch (err) {
				toast.error(err instanceof Error ? err.message : t("saveError"));
				return "error";
			}
		},
	}));

	const save = async () => {
		if (!hasText(body)) return toast.error(t("textMissing"));
		if (kind === "period" && !days) return toast.error(t("datesError"));
		if (forCompanion && !companion) return toast.error(t("companionNameMissing"));
		setSaving(true);
		try {
			const certificate = await api<Certificate>("/certificates", { method: "POST", body: payload() });
			await queryClient.invalidateQueries({ queryKey: certificatesKey(patient.id) });
			toast.success(t("saved"));
			openPrint(`/certificats/${certificate.id}`);
			setEdited(false);
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("saveError"));
		} finally {
			setSaving(false);
		}
	};

	// Removed after a « Terminer » that stopped: the one already given is cancelled.
	const remove = async () => {
		if (delivered.current) {
			try {
				await api(`/certificates/${delivered.current.id}/cancel`, { method: "POST" });
				void queryClient.invalidateQueries({ queryKey: certificatesKey(patient.id) });
			} catch (err) {
				return toast.error(err instanceof Error ? err.message : t("saveError"));
			}
		}
		onRemove?.();
	};

	return (
		<>
			{/* Folded once another is opened: one line, the form kept mounted (« Terminer » delivers it). */}
			{folded && (
				<FoldedForm
					icon={IconSignature}
					title={title}
					body={body}
					onOpen={() => onOpen?.()}
					remove={
						onRemove && (
							<Button type="button" variant="ghost" size="sm" className="h-7 font-normal" onClick={() => void remove()}>
								<IconBan /> {t("remove")}
							</Button>
						)
					}
				/>
			)}
			<div className={folded ? "hidden" : "contents"}>
				<Card
					icon={IconSignature}
					title={title}
					aside={
						withVisit &&
						onRemove && (
							<Button type="button" variant="ghost" size="sm" className="h-7 font-normal" onClick={() => void remove()}>
								<IconBan /> {t("remove")}
							</Button>
						)
					}
				>
					<div className="grid gap-4">
						<div className="grid gap-2">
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
						</div>

						<Tabs value={kind} onValueChange={(v) => changeKind(v as CertificateKind)}>
							<TabsList>
								<TabsTrigger value="day" className="px-3">
									{t("kind.day")}
								</TabsTrigger>
								<TabsTrigger value="period" className="px-3">
									{t("kind.period")}
								</TabsTrigger>
							</TabsList>
						</Tabs>

						{kind === "day" ? (
							<label className="grid w-48 gap-1 text-sm">
								<span className="text-muted-foreground text-xs">{t("date")}</span>
								<DatePicker value={startsOn} onChange={setStartsOn} />
							</label>
						) : (
							<div className="flex flex-wrap items-end gap-3">
								<label className="grid w-28 gap-1 text-sm">
									<span className="text-muted-foreground text-xs">{t("days")}</span>
									<Input
										type="number"
										min={1}
										max={365}
										value={days ?? ""}
										onChange={(e) => {
											const n = Math.min(365, Math.max(1, Number(e.target.value) || 1));
											setEndsOn(periodEnd(startsOn, n));
										}}
										className="h-9 tabular-nums"
									/>
								</label>
								<label className="grid w-44 gap-1 text-sm mr-3">
									<span className="text-muted-foreground text-xs">{t("from")}</span>
									<DatePicker
										value={startsOn}
										onChange={(day) => {
											// The length is kept: moving the start moves the end.
											if (day && days) setEndsOn(periodEnd(day, days));
											setStartsOn(day);
										}}
									/>
								</label>
								<label className="grid w-44 gap-1 text-sm">
									<span className="text-muted-foreground text-xs">{t("to")}</span>
									<DatePicker value={endsOn} min={startsOn} onChange={setEndsOn} invalid={!days} />
								</label>
							</div>
						)}

						<CertificateFinder
							models={models.data ?? []}
							kind={kind}
							onPick={(p) => {
								setPicked({ key: p.key, name: p.name, body: p.body });
								use({ key: p.key, body: p.body }, p.kind);
							}}
						/>

						<div className="grid gap-2">
							<div className="flex flex-wrap items-center gap-1.5">
								<span className="text-muted-foreground me-1 text-xs">{t("models")}</span>
								{picked && !BUILT_IN.some((m) => m.key === picked.key) && !models.data?.some((m) => m.id === picked.key) && (
									<ModelChip active={template.key === picked.key} onClick={() => use({ key: picked.key, body: picked.body })}>
										{picked.name}
									</ModelChip>
								)}
								{BUILT_IN.map((m) => (
									<ModelChip key={m.key} active={template.key === m.key} onClick={() => use({ key: m.key, body: m.body }, m.kind)}>
										{t(`builtIn.${m.key}`)}
									</ModelChip>
								))}
								{models.data?.map((m) => (
									<ModelChip key={m.id} active={template.key === m.id} onClick={() => use({ key: m.id, body: m.body })}>
										{m.name}
									</ModelChip>
								))}
								<Button type="button" variant="ghost" size="sm" className="h-7 font-normal" onClick={() => setManaging(true)}>
									<IconSettings /> {t("manageModels")}
								</Button>
							</div>
							<RichTextEditor
								id={`${uid}-text`}
								value={body}
								onChange={(html) => {
									setText(html);
									setEdited(true);
								}}
							/>
							{edited && (
								<button
									type="button"
									onClick={() => setEdited(false)}
									className="text-muted-foreground hover:text-foreground flex w-fit items-center gap-1 text-xs"
								>
									<IconReset className="size-3" /> {t("reapply")}
								</button>
							)}
						</div>

						{withVisit ? (
							<p className="text-muted-foreground border-t pt-4 text-xs">{t("deliveredWithFinish")}</p>
						) : (
							<div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
								<p className="text-muted-foreground text-xs">{t("final")}</p>
								<Button onClick={save} disabled={saving || patient.archivedAt !== null}>
									{saving ? <IconSpinner className="animate-spin" /> : <IconPrinter />} {t("saveAndPrint")}
								</Button>
							</div>
						)}
					</div>
				</Card>
			</div>
			<ModelsSheet open={managing} onOpenChange={setManaging} />
		</>
	);
}

/**
 * "Quel certificat ?": the doctor types a few letters of its name and picks
 * one of Cabinova's library or of their own models; a name the library
 * doesn't know gives a text to complete.
 */
function CertificateFinder({
	models,
	kind,
	onPick,
}: {
	models: CertificateModel[];
	/** The form's current kind, for a name the library doesn't have. */
	kind: CertificateKind;
	onPick: (picked: { key: string; name: string; body: string; kind?: CertificateKind }) => void;
}) {
	const t = useTranslations("dossier.certificate.finder");
	const [query, setQuery] = useState("");
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(0);

	const name = query.trim();
	const options = [
		...models
			.filter((m) => matches(name, m.name))
			.map((m) => ({ key: m.id, name: m.name, body: m.body, kind: undefined as CertificateKind | undefined, mine: true })),
		...CATALOG.filter((c) => matches(name, `${c.name} ${c.keywords}`)).map((c) => ({ ...c, mine: false })),
	];
	// A certificate the library doesn't have: its name, with blanks to complete.
	const custom = name.length >= 3 && !options.some((o) => fold(o.name) === fold(name));
	const count = options.length + (custom ? 1 : 0);

	const pick = (index: number) => {
		const option = options[index];
		if (option) onPick({ key: option.key, name: option.name, body: option.body, kind: option.kind });
		else if (custom) onPick({ key: `custom:${name}`, name, body: blankCertificate(name, kind) });
		else return;
		setQuery("");
		setOpen(false);
	};

	const onKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === "ArrowDown" || e.key === "ArrowUp") {
			e.preventDefault();
			setOpen(true);
			setActive((i) => (count ? (i + (e.key === "ArrowDown" ? 1 : count - 1)) % count : 0));
		} else if (e.key === "Enter") {
			e.preventDefault();
			pick(active);
		} else if (e.key === "Escape") setOpen(false);
	};

	return (
		<Popover open={open && count > 0} onOpenChange={setOpen}>
			<PopoverAnchor asChild>
				<div className="relative">
					<IconSearch className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2" />
					<Input
						role="combobox"
						aria-expanded={open && count > 0}
						aria-controls="certificate-finder"
						aria-label={t("label")}
						value={query}
						onChange={(e) => {
							setQuery(e.target.value);
							setActive(0);
							setOpen(true);
						}}
						onFocus={() => setOpen(true)}
						onKeyDown={onKeyDown}
						placeholder={t("placeholder")}
						maxLength={120}
						className="h-9 ps-9"
					/>
				</div>
			</PopoverAnchor>
			<PopoverContent
				align="start"
				className="w-(--radix-popover-trigger-width) p-1"
				onOpenAutoFocus={(e) => e.preventDefault()}
				onInteractOutside={(e) => {
					// A click back in the field keeps the list open.
					if (e.target instanceof Element && e.target.closest("[role=combobox]")) e.preventDefault();
				}}
			>
				<ul id="certificate-finder" role="listbox" className="max-h-72 overflow-y-auto">
					{options.map((o, i) => (
						<FinderOption key={o.key} active={i === active} onHover={() => setActive(i)} onPick={() => pick(i)}>
							<span className="min-w-0 flex-1 truncate">{o.name}</span>
							<span className="text-muted-foreground shrink-0 text-xs">
								{o.mine ? t("mine") : o.kind === "period" ? t("period") : t("day")}
							</span>
						</FinderOption>
					))}
					{custom && (
						<FinderOption active={active === options.length} onHover={() => setActive(options.length)} onPick={() => pick(options.length)}>
							<IconPlus className="text-muted-foreground size-4 shrink-0" />
							<span className="min-w-0 flex-1 truncate">{t("custom", { name })}</span>
						</FinderOption>
					)}
				</ul>
			</PopoverContent>
		</Popover>
	);
}

function FinderOption({
	active,
	onHover,
	onPick,
	children,
}: {
	active: boolean;
	onHover: () => void;
	onPick: () => void;
	children: React.ReactNode;
}) {
	return (
		<li
			role="option"
			aria-selected={active}
			onMouseEnter={onHover}
			// Before the field's blur closes the list.
			onMouseDown={(e) => e.preventDefault()}
			onClick={onPick}
			className={cn("flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm", active && "bg-accent")}
		>
			{children}
		</li>
	);
}

function ModelChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
	return (
		<Button
			type="button"
			variant="outline"
			size="sm"
			aria-pressed={active}
			onClick={onClick}
			className={cn("h-7 font-normal", active && "border-primary bg-primary/10 text-primary hover:bg-primary/15")}
		>
			{children}
		</Button>
	);
}

/** The patient's certificates: reprint, or cancel one given by mistake. */
function CertificateHistory({ patientId, only }: { patientId: string; only?: "patient" | "companion" }) {
	const t = useTranslations("dossier.certificate");
	const empty = useTranslations("common.empty");
	const format = useFormat();
	const history = useQuery({
		queryKey: certificatesKey(patientId),
		queryFn: () => api<Certificate[]>(`/certificates?patientId=${patientId}`),
		// This tab's side only: the patient's, or the accompagnants'.
		select: (all) => (only ? all.filter((c) => !!c.companion === (only === "companion")) : all),
	});

	return (
		<Card
			icon={IconHistory}
			title={t("history")}
			aside={history.data && history.data.length > 0 && <span className="text-muted-foreground text-xs tabular-nums">{history.data.length}</span>}
		>
			{history.isPending ? (
				<Skeleton className="h-16" />
			) : !history.data?.length ? (
				<p className="text-muted-foreground text-sm">{t("empty")}</p>
			) : (
				<ul className="divide-y">
					{history.data.map((c) => (
						<li key={c.id} className="flex flex-wrap items-center gap-3 py-2.5 first:pt-0 last:pb-0">
							<div className="min-w-0 flex-1">
								<p className={cn("text-sm font-medium", c.cancelledAt && "text-muted-foreground line-through")}>
									{c.kind === "period"
										? t("periodSummary", {
												days: periodDays(c.startsOn, c.endsOn ?? c.startsOn) ?? 1,
												from: format.date(c.startsOn),
												to: format.date(c.endsOn ?? c.startsOn),
											})
										: t("daySummary", { date: format.date(c.startsOn) })}
								</p>
								{c.companion && (
									<p className="text-primary flex items-center gap-1 text-xs font-medium">
										<IconUsers className="size-3" />
										<span className="truncate">{t("forCompanion", { name: c.companion.name })}</span>
									</p>
								)}
								<p className="text-muted-foreground text-xs">
									{t("givenOn", { date: format.date(c.createdAt), by: c.practitioner ?? empty("unknown") })}
									{c.cancelledAt && ` · ${t("cancelledOn", { date: format.date(c.cancelledAt), by: c.cancelledBy ?? empty("unknown") })}`}
								</p>
							</div>
							{c.cancelledAt ? (
								<Badge variant="destructive">{t("cancelled")}</Badge>
							) : (
								<HistoryActions certificate={c} />
							)}
						</li>
					))}
				</ul>
			)}
		</Card>
	);
}

function HistoryActions({ certificate }: { certificate: Certificate }) {
	const t = useTranslations("dossier.certificate");
	const queryClient = useQueryClient();
	// Cancelling can't be undone: a first click asks, a second one cancels.
	const [confirming, setConfirming] = useState(false);
	const [pending, setPending] = useState(false);

	const cancel = async () => {
		setPending(true);
		try {
			await api(`/certificates/${certificate.id}/cancel`, { method: "POST" });
			await queryClient.invalidateQueries({ queryKey: ["certificates"] });
			toast.success(t("cancelDone"));
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("saveError"));
		} finally {
			setPending(false);
			setConfirming(false);
		}
	};

	return (
		<span className="flex items-center gap-1">
			<Button asChild variant="outline" size="sm" className="h-8">
				<PrintLink href={`/certificats/${certificate.id}`}>
					<IconPrinter /> {t("print")}
				</PrintLink>
			</Button>
			{confirming ? (
				<Button variant="destructive" size="sm" className="h-8" disabled={pending} onClick={cancel} onBlur={() => setConfirming(false)}>
					{pending ? <IconSpinner className="animate-spin" /> : <IconBan />} {t("confirmCancel")}
				</Button>
			) : (
				<Button variant="ghost" size="sm" className="text-destructive hover:text-destructive h-8" onClick={() => setConfirming(true)}>
					<IconBan /> {t("cancel")}
				</Button>
			)}
		</span>
	);
}
