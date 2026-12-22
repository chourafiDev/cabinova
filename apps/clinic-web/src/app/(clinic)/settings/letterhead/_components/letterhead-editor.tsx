"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { type AppIcon, IconCamera, IconChevronDown, IconDocument, IconPlus, IconSpinner, IconText } from "@/components/icons";
import { RichTextEditor } from "@/components/rich-text-editor";
import { LetterheadFooter, LetterheadHeader, LetterheadWatermark, letterheadStyle } from "@/components/letterhead";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";
import {
	draftLetterhead,
	LETTERHEAD_COLORS,
	LETTERHEAD_DOCUMENTS,
	LETTERHEAD_KEY,
	type Letterhead,
	type LetterheadDocument,
	type LetterheadSide,
	LOGO_MAX_LENGTH,
	LOGO_MAX_PX,
	WATERMARK_OPACITY,
} from "@/lib/letterhead";
import { hasText } from "@/lib/rich-text";
import { cn } from "@/lib/utils";
import { SettingsCard } from "../../_components/settings-card";

/** As the print pages (ordonnances/[id]): the paper in mm, its text size. */
const PAPER = {
	a4: { width: 210, height: 297, text: "text-sm" },
	a5: { width: 148, height: 210, text: "text-[12.5px]" },
} as const;
type Format = keyof typeof PAPER;
const MM = 96 / 25.4;

type Section = "logo" | "fr" | "ar" | "footer";

/** What is printed: blank lines dropped. */
function printed(l: Letterhead): Letterhead {
	const side = (s: LetterheadSide): LetterheadSide => ({
		name: s.name.trim(),
		lines: s.lines.map((x) => x.trim()).filter(Boolean),
		body: hasText(s.body) ? s.body : "",
	});
	return { ...l, fr: side(l.fr), ar: side(l.ar), footer: hasText(l.footer) ? l.footer : "" };
}

/** A photo shrunk to LOGO_MAX_PX wide (WebP, PNG where not supported); an SVG as it is. */
async function readLogo(file: File): Promise<string> {
	if (file.type === "image/svg+xml") {
		return new Promise((resolve, reject) => {
			const reader = new FileReader();
			reader.onload = () => resolve(String(reader.result));
			reader.onerror = () => reject(reader.error);
			reader.readAsDataURL(file);
		});
	}
	const bitmap = await createImageBitmap(file);
	const scale = Math.min(1, LOGO_MAX_PX / bitmap.width);
	const canvas = document.createElement("canvas");
	canvas.width = Math.round(bitmap.width * scale);
	canvas.height = Math.round(bitmap.height * scale);
	canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	bitmap.close();
	const webp = canvas.toDataURL("image/webp", 0.9);
	return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/png");
}

/**
 * Paramètres › Papier à en-tête: the fields on the left, the paper as it
 * prints in the middle, how to look at it (document, format) and the colour
 * on the right. Nothing changes on the documents until « Enregistrer ».
 */
export function LetterheadEditor({ doctor, specialty }: { doctor: string; specialty: string | null }) {
	const t = useTranslations("settings.letterhead");
	const saved = useQuery({
		queryKey: LETTERHEAD_KEY,
		queryFn: () => api<{ letterhead: Letterhead | null }>("/letterhead").then((r) => r.letterhead),
	});
	if (!saved.isSuccess) {
		return (
			<SettingsCard title={t("title")} description={t("description")}>
				<Skeleton className="h-[560px] w-full rounded-xl" />
			</SettingsCard>
		);
	}
	return <Editor saved={saved.data} doctor={doctor} specialty={specialty} />;
}

function Editor({ saved, doctor, specialty }: { saved: Letterhead | null; doctor: string; specialty: string | null }) {
	const t = useTranslations("settings.letterhead");
	const queryClient = useQueryClient();
	const [draft, setDraft] = useState<Letterhead>(() => saved ?? draftLetterhead(doctor, specialty));
	const [open, setOpen] = useState<Section>("fr");
	const [document, setDocument] = useState<LetterheadDocument>("prescription");
	const [format, setFormat] = useState<Format>("a4");
	const [resetting, setResetting] = useState(false);

	const save = useMutation({
		mutationFn: (l: Letterhead) => api<Letterhead>("/letterhead", { method: "PUT", body: JSON.stringify(printed(l)) }),
		onSuccess: (l) => {
			queryClient.setQueryData(LETTERHEAD_KEY, l);
			setDraft(l);
			toast.success(t("saved"));
		},
		onError: () => toast.error(t("saveError")),
	});
	const reset = useMutation({
		mutationFn: () => api("/letterhead", { method: "DELETE" }),
		onSuccess: () => {
			queryClient.setQueryData(LETTERHEAD_KEY, null);
			setDraft(draftLetterhead(doctor, specialty));
			setResetting(false);
			toast.success(t("resetDone"));
		},
		onError: () => toast.error(t("saveError")),
	});

	const dirty = JSON.stringify(printed(draft)) !== JSON.stringify(saved ? printed(saved) : null);
	const set = (patch: Partial<Letterhead>) => setDraft({ ...draft, ...patch });
	const setSide = (key: "fr" | "ar", patch: Partial<LetterheadSide>) => set({ [key]: { ...draft[key], ...patch } });

	return (
		<SettingsCard
			title={t("title")}
			description={t("description")}
			action={
				<div className="flex items-center gap-2">
					{dirty && <span className="text-muted-foreground hidden text-xs sm:inline">{t("unsaved")}</span>}
					{saved && (
						<Button type="button" variant="outline" size="sm" onClick={() => setResetting(true)}>
							{t("reset")}
						</Button>
					)}
					<Button type="button" size="sm" disabled={!dirty || save.isPending} onClick={() => save.mutate(draft)}>
						{save.isPending && <IconSpinner className="animate-spin" />}
						{t("save")}
					</Button>
				</div>
			}
		>
			{!saved && <p className="bg-muted text-muted-foreground mb-4 rounded-lg px-3 py-2 text-xs">{t("notYet")}</p>}

			<div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)_240px]">
				{/* The fields. */}
				<div className="grid content-start gap-2">
					<Panel icon={IconCamera} title={t("sections.logo")} open={open === "logo"} onToggle={() => setOpen("logo")}>
						<LogoField logo={draft.logo} onChange={(logo) => set({ logo })} />
					</Panel>
					<Panel icon={IconText} title={t("sections.fr")} open={open === "fr"} onToggle={() => setOpen("fr")}>
						<SideFields side={draft.fr} onChange={(patch) => setSide("fr", patch)} />
					</Panel>
					<Panel icon={IconText} title={t("sections.ar")} open={open === "ar"} onToggle={() => setOpen("ar")}>
						<SideFields side={draft.ar} arabic onChange={(patch) => setSide("ar", patch)} />
					</Panel>
					<Panel icon={IconDocument} title={t("sections.footer")} open={open === "footer"} onToggle={() => setOpen("footer")}>
						<div className="grid gap-1.5">
							<label htmlFor="lh-footer" className="text-sm font-medium">
								{t("fields.footer")}
							</label>
							<RichTextEditor id="lh-footer" dir="auto" value={draft.footer} onChange={(footer) => set({ footer })} minHeight="min-h-28" />
							<p className="text-muted-foreground text-xs">{t("fields.footerHint")}</p>
						</div>
					</Panel>
				</div>

				{/* The paper. */}
				<Preview letterhead={printed(draft)} document={document} format={format} />

				{/* How to look at it, and the colour. */}
				<aside className="grid content-start gap-5">
					<Option label={t("preview.document")}>
						<div className="grid gap-1">
							{LETTERHEAD_DOCUMENTS.map((d) => (
								<button
									key={d}
									type="button"
									onClick={() => setDocument(d)}
									className={cn(
										"rounded-md px-3 py-1.5 text-start text-sm transition-colors",
										d === document ? "bg-primary/10 text-primary font-medium" : "hover:bg-muted text-muted-foreground",
									)}
								>
									{t(`documents.${d}`)}
								</button>
							))}
						</div>
					</Option>
					<Option label={t("preview.format")}>
						<div className="bg-muted grid grid-cols-2 gap-1 rounded-lg p-1">
							{(["a4", "a5"] as const).map((f) => (
								<button
									key={f}
									type="button"
									onClick={() => setFormat(f)}
									className={cn(
										"rounded-md py-1 text-sm font-medium",
										f === format ? "bg-background shadow-sm" : "text-muted-foreground",
									)}
								>
									{f.toUpperCase()}
								</button>
							))}
						</div>
					</Option>
					<Option label={t("preview.color")}>
						<div className="flex flex-wrap items-center gap-2">
							{LETTERHEAD_COLORS.map((c) => (
								<button
									key={c}
									type="button"
									aria-label={c}
									aria-pressed={c === draft.color}
									onClick={() => set({ color: c })}
									className={cn(
										"size-7 rounded-full ring-offset-2 ring-offset-background transition-shadow",
										c === draft.color && "ring-foreground ring-2",
									)}
									style={{ backgroundColor: c }}
								/>
							))}
							<label
								title={t("preview.customColor")}
								className={cn(
									"relative flex size-7 cursor-pointer items-center justify-center rounded-full border border-dashed ring-offset-2 ring-offset-background",
									!LETTERHEAD_COLORS.includes(draft.color) && "ring-foreground ring-2",
								)}
								style={LETTERHEAD_COLORS.includes(draft.color) ? undefined : { backgroundColor: draft.color }}
							>
								{LETTERHEAD_COLORS.includes(draft.color) && <IconPlus className="text-muted-foreground size-3.5" />}
								<input
									type="color"
									value={draft.color}
									onChange={(e) => set({ color: e.target.value })}
									aria-label={t("preview.customColor")}
									className="absolute inset-0 cursor-pointer opacity-0"
								/>
							</label>
						</div>
					</Option>
					<Option label={t("preview.watermark")}>
						<label className="flex items-start gap-3 text-sm">
							<Switch
								checked={draft.watermark}
								onCheckedChange={(watermark) => set({ watermark })}
								disabled={!draft.logo}
								className="mt-0.5"
							/>
							<span className="text-muted-foreground text-xs">{t("preview.watermarkHint")}</span>
						</label>
						{draft.watermark && draft.logo && (
							<label className="mt-3 grid gap-1.5">
								<span className="text-muted-foreground flex items-center justify-between text-xs">
									{t("preview.watermarkOpacity")}
									<span className="text-foreground font-medium tabular-nums">{draft.watermarkOpacity} %</span>
								</span>
								<input
									type="range"
									min={WATERMARK_OPACITY.min}
									max={WATERMARK_OPACITY.max}
									step={1}
									value={draft.watermarkOpacity}
									onChange={(e) => set({ watermarkOpacity: Number(e.target.value) })}
									className="accent-primary w-full cursor-pointer"
								/>
							</label>
						)}
					</Option>
					<p className="text-muted-foreground text-xs">{t("preview.sample")}</p>
				</aside>
			</div>

			<Dialog open={resetting} onOpenChange={setResetting}>
				<DialogContent className="sm:max-w-md" showCloseButton={false}>
					<DialogHeader>
						<DialogTitle>{t("resetTitle")}</DialogTitle>
						<DialogDescription>{t("resetHint")}</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button type="button" variant="outline" onClick={() => setResetting(false)}>
							{t("cancel")}
						</Button>
						<Button type="button" variant="destructive" disabled={reset.isPending} onClick={() => reset.mutate()}>
							{reset.isPending && <IconSpinner className="animate-spin" />}
							{t("reset")}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</SettingsCard>
	);
}

/** One block of fields, folded but for the one being filled. */
function Panel({
	icon: Icon,
	title,
	open,
	onToggle,
	children,
}: {
	icon: AppIcon;
	title: string;
	open: boolean;
	onToggle: () => void;
	children: React.ReactNode;
}) {
	return (
		<section className="rounded-xl border">
			<button
				type="button"
				onClick={onToggle}
				aria-expanded={open}
				className="flex w-full items-center gap-2.5 px-4 py-3 text-start text-sm font-medium"
			>
				<Icon className="text-muted-foreground size-4" />
				<span className="flex-1">{title}</span>
				<IconChevronDown className={cn("text-muted-foreground size-4 transition-transform", open && "rotate-180")} />
			</button>
			{open && <div className="grid gap-4 border-t px-4 py-4">{children}</div>}
		</section>
	);
}

function Option({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<div className="grid gap-2">
			<p className="text-muted-foreground text-xs font-medium">{label}</p>
			{children}
		</div>
	);
}

function LogoField({ logo, onChange }: { logo: string | null; onChange: (logo: string | null) => void }) {
	const t = useTranslations("settings.letterhead.logo");
	const input = useRef<HTMLInputElement>(null);
	const pick = async (file: File | undefined) => {
		if (!file) return;
		try {
			const url = await readLogo(file);
			if (url.length > LOGO_MAX_LENGTH) toast.error(t("tooBig"));
			else onChange(url);
		} catch {
			toast.error(t("invalid"));
		}
	};
	return (
		<div className="grid gap-3">
			<div className="bg-muted/40 flex h-32 items-center justify-center rounded-lg border border-dashed">
				{logo ? (
					// eslint-disable-next-line @next/next/no-img-element -- a data URL, nothing to optimize
					<img src={logo} alt="" className="max-h-24 max-w-[80%] object-contain" />
				) : (
					<IconCamera className="text-muted-foreground size-8" />
				)}
			</div>
			<div className="flex gap-2">
				<Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
					{logo ? t("replace") : t("choose")}
				</Button>
				{logo && (
					<Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => onChange(null)}>
						{t("remove")}
					</Button>
				)}
			</div>
			<p className="text-muted-foreground text-xs">{t("hint")}</p>
			<input
				ref={input}
				type="file"
				accept="image/png,image/jpeg,image/webp,image/svg+xml"
				hidden
				onChange={(e) => {
					void pick(e.target.files?.[0]);
					e.target.value = "";
				}}
			/>
		</div>
	);
}

function SideFields({
	side,
	arabic,
	onChange,
}: {
	side: LetterheadSide;
	arabic?: boolean;
	onChange: (patch: Partial<LetterheadSide>) => void;
}) {
	const t = useTranslations("settings.letterhead.fields");
	const id = arabic ? "lh-ar" : "lh-fr";
	const dir = arabic ? "rtl" : "ltr";
	return (
		<>
			<div className="grid gap-1.5">
				<label htmlFor={`${id}-name`} className="text-sm font-medium">
					{t("name")}
				</label>
				<Input
					id={`${id}-name`}
					dir={dir}
					value={side.name}
					maxLength={80}
					placeholder={arabic ? undefined : t("namePlaceholder")}
					onChange={(e) => onChange({ name: e.target.value })}
				/>
			</div>
			<LinesField id={`${id}-lines`} label={t("lines")} hint={t("linesHint")} value={side.lines} max={4} dir={dir} onChange={(lines) => onChange({ lines })} />
			<div className="grid gap-1.5">
				<label htmlFor={`${id}-body`} className="text-sm font-medium">
					{t("body")}
				</label>
				<RichTextEditor
					id={`${id}-body`}
					dir={dir}
					value={side.body}
					onChange={(body) => onChange({ body })}
					minHeight="min-h-40"
				/>
				<p className="text-muted-foreground text-xs">{t("bodyHint")}</p>
			</div>
		</>
	);
}

/** A few short lines, one per printed line. */
function LinesField({
	id,
	label,
	hint,
	value,
	max,
	dir,
	onChange,
}: {
	id: string;
	label: string;
	hint: string;
	value: string[];
	max: number;
	dir: "ltr" | "rtl" | "auto";
	onChange: (lines: string[]) => void;
}) {
	return (
		<div className="grid gap-1.5">
			<label htmlFor={id} className="text-sm font-medium">
				{label}
			</label>
			<Textarea
				id={id}
				dir={dir}
				rows={Math.max(2, Math.min(max, value.length))}
				value={value.join("\n")}
				onChange={(e) => onChange(e.target.value.split("\n").slice(0, max).map((line) => line.slice(0, 200)))}
				className="min-h-0 resize-none"
			/>
			<p className="text-muted-foreground text-xs">{hint}</p>
		</div>
	);
}

/** The paper, as the print page draws it, scaled to the column. */
function Preview({ letterhead: l, document, format }: { letterhead: Letterhead; document: LetterheadDocument; format: Format }) {
	const box = useRef<HTMLDivElement>(null);
	const [width, setWidth] = useState(0);
	useEffect(() => {
		const el = box.current;
		if (!el) return;
		const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
		observer.observe(el);
		return () => observer.disconnect();
	}, []);
	const paper = PAPER[format];
	const scale = width ? Math.min(1, width / (paper.width * MM)) : 0;

	return (
		<div className="bg-muted/50 rounded-xl border p-2">
			<div ref={box} className="mx-auto w-full" style={{ maxWidth: paper.width * MM }}>
				<div style={{ height: paper.height * MM * scale }} className={cn(!scale && "invisible")}>
					<article
						className={cn(
							"relative isolate flex origin-top-left flex-col rounded-xl overflow-hidden bg-white p-[8mm] text-zinc-900 shadow-sm rtl:origin-top-right",
							paper.text,
						)}
						style={{
							...letterheadStyle(l),
							width: `${paper.width}mm`,
							minHeight: `${paper.height}mm`,
							height: `${paper.height}mm`,
							transform: `scale(${scale})`,
						}}
					>
						<LetterheadWatermark letterhead={l} />
						<LetterheadHeader letterhead={l} />
						<SampleBody document={document} />
						<LetterheadFooter letterhead={l} pad="8mm" className="mt-6" />
					</article>
				</div>
			</div>
		</div>
	);
}

/** What the document's own content looks like, greyed: it comes from each document. */
const TITLES: Record<LetterheadDocument, string> = {
	prescription: "Ordonnance",
	certificate: "Certificat médical",
	report: "Compte rendu",
	letter: "Lettre",
	lab: "Bilan biologique",
};

function SampleBody({ document }: { document: LetterheadDocument }) {
	const t = useTranslations("settings.letterhead.sample");
	return (
		<div dir="ltr" className="flex flex-1 flex-col text-start">
			<div className="mt-[2.2em] flex justify-between gap-6">
				<p>
					<span className="text-zinc-500">{t("patient")} : </span>
					<strong>Mme Salma EL AMRANI</strong>
				</p>
				<p>
					<span className="text-zinc-500">{t("date")} : </span>
					19/12/2026
				</p>
			</div>
			<h1 className="mt-[2em] mb-[1.5em] text-center text-[1.1em] font-semibold tracking-[0.3em] uppercase">{TITLES[document]}</h1>
		</div>
	);
}
