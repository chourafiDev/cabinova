"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { IconPlus, IconSpinner } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCoverages } from "@/hooks/use-coverages";
import { useInlineEscape } from "@/hooks/use-inline-escape";
import { api } from "@/lib/api-client";
import { COVERAGE_NAME_MAX, coverageLabel, type CoverageOption, COVERAGES_KEY } from "@/lib/patients";

/** The last item: types a new coverage instead of choosing one. */
const ADD_COVERAGE = "__add__";

/**
 * The patient's health coverage: « Aucune », the cabinet's list (Paramètres ›
 * Couvertures), then « Ajouter une couverture… », which saves a new one for
 * everyone and picks it.
 */
export function CoverageSelect({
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
	const names = useCoverages().data.map((c) => c.name);
	// Since removed from the list (or the list is loading): still this patient's.
	const orphan = value !== "none" && !names.includes(value) ? value : null;
	const [adding, setAdding] = useState(false);
	const field = useRef<HTMLInputElement>(null);
	useInlineEscape(field, () => setAdding(false));
	const [name, setName] = useState("");
	const [saving, setSaving] = useState(false);

	const add = async () => {
		const trimmed = name.trim();
		if (trimmed.length < 2 || saving) return;
		setSaving(true);
		try {
			const saved = await api<CoverageOption>("/coverages", { method: "POST", body: JSON.stringify({ name: trimmed }) });
			// Shown at once; the refetch puts it in its place.
			queryClient.setQueryData<CoverageOption[]>(COVERAGES_KEY, (all = []) =>
				all.some((c) => c.id === saved.id) ? all : [...all, saved],
			);
			void queryClient.invalidateQueries({ queryKey: COVERAGES_KEY });
			onChange(saved.name);
			setAdding(false);
			setName("");
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("addCoverageError"));
		} finally {
			setSaving(false);
		}
	};

	if (adding) {
		return (
			<div className="flex gap-2">
				<Input
					ref={field}
					id={id}
					autoFocus
					maxLength={COVERAGE_NAME_MAX}
					placeholder={t("newCoveragePlaceholder")}
					value={name}
					onChange={(e) => setName(e.target.value)}
					// Picking « Ajouter… » with Enter lands here before the key is done: it would save the patient.
					onKeyPress={(e) => {
						if (e.key === "Enter") e.preventDefault();
					}}
					onKeyDown={(e) => {
						// Inside the patient form: Enter adds the coverage, not saves the patient.
						if (e.key === "Enter") {
							e.preventDefault();
							e.stopPropagation();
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
		<Select value={value} onValueChange={(v) => (v === ADD_COVERAGE ? setAdding(true) : onChange(v))}>
			<SelectTrigger id={id} className="w-full" onBlur={onBlur}>
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				<SelectItem value="none" className="text-muted-foreground">
					{common("coverage.none")}
				</SelectItem>
				{(names.length > 0 || orphan) && <SelectSeparator />}
				{[...names, ...(orphan ? [orphan] : [])].map((c) => (
					<SelectItem key={c} value={c}>
						{coverageLabel(c, common)}
					</SelectItem>
				))}
				<SelectSeparator />
				<SelectItem value={ADD_COVERAGE} className="text-primary">
					<IconPlus />
					{t("addCoverage")}
				</SelectItem>
			</SelectContent>
		</Select>
	);
}
