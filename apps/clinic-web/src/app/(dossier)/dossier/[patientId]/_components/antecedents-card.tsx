"use client";

import { cn } from "@/lib/utils";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { type AppIcon, IconHeartPulse, IconNote } from "@/components/icons";
import { RichTextEditor } from "@/components/rich-text-editor";
import { api } from "@/lib/api-client";
import type { PhraseField } from "@/lib/consultations";
import type { PatientFile } from "@/lib/patients";
import { htmlToText, textToHtml } from "@/lib/rich-text";
import { PhrasesMenu } from "./phrases-menu";
import { SaveStatus, type SaveState } from "./save-status";

/** Saved this long after the doctor stops typing. */
const AUTOSAVE_MS = 800;

/** The patient's rich-text notes that stay the same at every visit, and where each is saved. */
const NOTES = {
	antecedents: {
		path: "antecedents",
		icon: IconHeartPulse,
		title: "sections.antecedents",
		hint: "antecedentsHint",
		// The doctor's "Modèles" for it, like the Motif's.
		phrases: "history",
	},
	permanentNote: {
		path: "permanent-note",
		icon: IconNote,
		title: "sections.permanentNote",
		hint: "permanentNoteHint",
		phrases: null,
	},
} as const satisfies Record<
	string,
	{ path: string; icon: AppIcon; title: string; hint: string; phrases: PhraseField | null }
>;
type NoteField = keyof typeof NOTES;

/** A note written before the editor (plain text) opens as paragraphs. */
const asHtml = (value: string | null | undefined) =>
	!value ? "" : value.trimStart().startsWith("<") ? value : textToHtml(value);

/**
 * One rich-text note on the patient, the same at every visit, saved as the
 * doctor types: the antécédents, or the permanent note (also shown in the
 * header's alerts).
 */
export function PatientNoteCard({ patient, field }: { patient: PatientFile; field: NoteField }) {
	const t = useTranslations("dossier");
	const queryClient = useQueryClient();
	const note = NOTES[field];
	const initial = asHtml(patient.medicalProfile?.[field]);
	const [value, setValue] = useState(initial);
	const [state, setState] = useState<SaveState>({ status: "idle" });
	const saved = useRef(initial);
	const latest = useRef(initial);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

	const save = useCallback(async () => {
		const html = latest.current;
		if (html === saved.current) return;
		setState({ status: "saving" });
		try {
			const result = await api<Record<NoteField, string | null> & { updatedAt: string }>(
				`/patients/${patient.id}/${note.path}`,
				{ method: "PUT", body: JSON.stringify({ [field]: html }) },
			);
			saved.current = html;
			setState({ status: "saved", at: result.updatedAt });
			// The cached file follows (a first note creates the profile: refetched instead).
			if (patient.medicalProfile) {
				queryClient.setQueryData<PatientFile>(["patient", patient.id], (p) =>
					p?.medicalProfile ? { ...p, medicalProfile: { ...p.medicalProfile, [field]: result[field] } } : p,
				);
			} else void queryClient.invalidateQueries({ queryKey: ["patient", patient.id] });
		} catch {
			setState({ status: "error" });
		}
	}, [field, note.path, patient.id, patient.medicalProfile, queryClient]);

	// Leaving the page: what was typed is still sent.
	useEffect(
		() => () => {
			if (timer.current) {
				clearTimeout(timer.current);
				void save();
			}
		},
		[save],
	);

	const change = (html: string) => {
		setValue(html);
		latest.current = html;
		if (timer.current) clearTimeout(timer.current);
		timer.current = setTimeout(() => {
			timer.current = null;
			void save();
		}, AUTOSAVE_MS);
	};

	const Icon = note.icon;
	return (
		<section className={FRAME}>
			<header className={cn(FRAME_HEADER, "justify-start gap-2")}>
				<span className="bg-primary/10 text-primary flex size-6 items-center justify-center rounded-md">
					<Icon className="size-3.5" />
				</span>
				<h2 className="text-sm font-medium">{t(note.title)}</h2>
				<span className="ms-auto flex items-center gap-2">
					<SaveStatus state={state} />
					{note.phrases && (
						<PhrasesMenu
							field={note.phrases}
							value={htmlToText(value)}
							// On its own line, after what's written.
							onInsert={(text) => change(`${latest.current}${textToHtml(text)}`)}
						/>
					)}
				</span>
			</header>
			{/* One white card: the editor fills it (no box of its own), the sheet shows the focus. */}
			<div className={cn(SHEET, "focus-within:border-ring focus-within:ring-ring/50 focus-within:ring-3")}>
				<RichTextEditor
					id={`patient-${field}`}
					value={value}
					onChange={change}
					minHeight={field === "permanentNote" ? "min-h-20" : "min-h-32"}
					bare
				/>
				<p className="text-muted-foreground border-t px-4 py-2 text-xs">{t(note.hint)}</p>
			</div>
		</section>
	);
}
