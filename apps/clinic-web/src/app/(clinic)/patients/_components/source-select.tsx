"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { IconPlus, IconSpinner } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useInlineEscape } from "@/hooks/use-inline-escape";
import { api } from "@/lib/api-client";
import {
	type CustomSource,
	isBuiltInSource,
	PATIENT_SOURCES,
	PATIENT_SOURCES_KEY,
	SOURCE_NAME_MAX,
} from "@/lib/patients";

/** The "not provided" choice (an item can't have an empty value). */
const NO_SOURCE = "__none__";
/** The last item: types a new source instead of choosing one. */
const ADD_SOURCE = "__add__";

/**
 * "How did they hear of us": the built-in answers, then the ones the
 * cabinet added, then "Add a source…", which saves a new one for everyone
 * and picks it.
 */
export function SourceSelect({
	id,
	value,
	onChange,
	onBlur,
}: {
	id: string;
	value: string;
	onChange: (value: string) => void;
	onBlur?: () => void;
}) {
	const t = useTranslations("patients.form");
	const common = useTranslations("common");
	const queryClient = useQueryClient();
	const custom = useQuery({
		queryKey: PATIENT_SOURCES_KEY,
		queryFn: () => api<CustomSource[]>("/patient-sources"),
		staleTime: 5 * 60_000,
	});
	const [adding, setAdding] = useState(false);
	const field = useRef<HTMLInputElement>(null);
	useInlineEscape(field, () => setAdding(false));
	const [name, setName] = useState("");
	const [saving, setSaving] = useState(false);

	const names = (custom.data ?? []).map((s) => s.name);
	// A saved source no longer in the list still shows as chosen.
	const orphan = value && !isBuiltInSource(value) && !names.includes(value) ? value : null;

	async function add() {
		const trimmed = name.trim().replace(/\s+/g, " ");
		if (trimmed.length < 2) return;
		setSaving(true);
		try {
			const saved = await api<CustomSource>("/patient-sources", {
				method: "POST",
				body: JSON.stringify({ name: trimmed }),
			});
			queryClient.setQueryData<CustomSource[]>(PATIENT_SOURCES_KEY, (list = []) =>
				list.some((s) => s.id === saved.id)
					? list
					: [...list, saved].sort((a, b) => a.name.localeCompare(b.name)),
			);
			onChange(saved.name);
			setAdding(false);
			setName("");
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("addSourceError"));
		} finally {
			setSaving(false);
		}
	}

	if (adding) {
		return (
			<div className="flex gap-2">
				<Input
					ref={field}
					id={id}
					autoFocus
					maxLength={SOURCE_NAME_MAX}
					placeholder={t("newSourcePlaceholder")}
					value={name}
					onChange={(e) => setName(e.target.value)}
					// Picking « Ajouter… » with Enter lands here before the key is done: it would save the patient.
					onKeyPress={(e) => {
						if (e.key === "Enter") e.preventDefault();
					}}
					onKeyDown={(e) => {
						// Inside the patient form: Enter adds the source, not saves the patient.
						if (e.key === "Enter") {
							e.preventDefault();
							void add();
						}
					}}
				/>
				<Button type="button" disabled={saving || name.trim().length < 2} onClick={add}>
					{saving && <IconSpinner className="animate-spin" />}
					{t("addSourceSubmit")}
				</Button>
				<Button type="button" variant="ghost" onClick={() => setAdding(false)}>
					{t("addSourceCancel")}
				</Button>
			</div>
		);
	}

	return (
		<Select
			// "" shows the placeholder; "Non renseignée" clears a choice.
			value={value}
			onValueChange={(v) => {
				if (v === ADD_SOURCE) setAdding(true);
				else onChange(v === NO_SOURCE ? "" : v);
			}}
		>
			<SelectTrigger id={id} className="w-full" onBlur={onBlur}>
				<SelectValue placeholder={t("sourcePlaceholder")} />
			</SelectTrigger>
			<SelectContent>
				<SelectItem value={NO_SOURCE} className="text-muted-foreground">
					{t("sourceNone")}
				</SelectItem>
				{PATIENT_SOURCES.map((key) => (
					<SelectItem key={key} value={key}>
						{common(`source.${key}`)}
					</SelectItem>
				))}
				{(names.length > 0 || orphan) && <SelectSeparator />}
				{names.map((n) => (
					<SelectItem key={n} value={n}>
						{n}
					</SelectItem>
				))}
				{orphan && <SelectItem value={orphan}>{orphan}</SelectItem>}
				<SelectSeparator />
				<SelectItem value={ADD_SOURCE} className="text-primary">
					<IconPlus />
					{t("addSource")}
				</SelectItem>
			</SelectContent>
		</Select>
	);
}
