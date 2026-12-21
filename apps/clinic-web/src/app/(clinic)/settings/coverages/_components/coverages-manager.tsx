"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconEdit, IconMore, IconPlus, IconSpinner, IconTrash } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api-client";
import { COVERAGE_NAME_MAX, coverageLabel, type CoverageOption, COVERAGES_KEY, type ManagedCoverage } from "@/lib/patients";
import { SettingsCard, SHEET_LIST } from "../../_components/settings-card";

/** The cabinet's coverages, all of them renamed and removed here (the Moroccan schemes it started with too). */
export function CoveragesManager({ coverages }: { coverages: ManagedCoverage[] }) {
	const t = useTranslations("settings.coverages");
	const common = useTranslations("common");
	// Kept while the dialog closes (no flash of the other title); n remounts it on each opening.
	const [dialog, setDialog] = useState<{ coverage: ManagedCoverage | null; open: boolean; n: number }>({
		coverage: null,
		open: false,
		n: 0,
	});
	const edit = (coverage: ManagedCoverage | null) => setDialog((d) => ({ coverage, open: true, n: d.n + 1 }));
	const [removing, setRemoving] = useState<ManagedCoverage | null>(null);

	return (
		<>
			<SettingsCard
				title={t("title")}
				description={t("description")}
				action={
					<Button size="sm" onClick={() => edit(null)}>
						<IconPlus /> {t("new")}
					</Button>
				}
			>
				{coverages.length === 0 ? (
					<p className="text-muted-foreground rounded-lg border border-dashed p-4 text-center text-sm">{t("empty")}</p>
				) : (
					<ul className={SHEET_LIST}>
						{coverages.map((s) => (
							<li key={s.id} className="flex items-center gap-3 px-5 py-2">
								<span className="min-w-0 flex-1 truncate text-sm font-medium">{coverageLabel(s.name, common)}</span>
								<span className="text-muted-foreground shrink-0 text-xs">{t("patients", { count: s.patients })}</span>
								<DropdownMenu>
									<DropdownMenuTrigger asChild>
										<Button variant="ghost" size="icon" className="size-8" aria-label={t("actionsFor", { name: coverageLabel(s.name, common) })}>
											<IconMore />
										</Button>
									</DropdownMenuTrigger>
									<DropdownMenuContent align="end" className="min-w-40">
										<DropdownMenuItem onSelect={() => edit(s)}>
											<IconEdit /> {t("rename")}
										</DropdownMenuItem>
										<DropdownMenuSeparator />
										<DropdownMenuItem variant="destructive" onSelect={() => setRemoving(s)}>
											<IconTrash /> {t("delete")}
										</DropdownMenuItem>
									</DropdownMenuContent>
								</DropdownMenu>
							</li>
						))}
					</ul>
				)}
			</SettingsCard>

			<CoverageDialog
				key={dialog.n}
				coverage={dialog.coverage}
				open={dialog.open}
				onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
			/>
			<RemoveCoverageDialog coverage={removing} onOpenChange={(o) => !o && setRemoving(null)} />
		</>
	);
}

/** After a change: this page and the patient form's list. */
function useRefresh() {
	const router = useRouter();
	const queryClient = useQueryClient();
	return () => {
		router.refresh();
		void queryClient.invalidateQueries({ queryKey: COVERAGES_KEY });
	};
}

function CoverageDialog({
	coverage,
	open,
	onOpenChange,
}: {
	coverage: ManagedCoverage | null;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const t = useTranslations("settings.coverages");
	const settings = useTranslations("settings.common");
	const common = useTranslations("common");
	const refresh = useRefresh();
	const current = coverage ? coverageLabel(coverage.name, common) : "";
	const [name, setName] = useState(current);
	const [error, setError] = useState<string | null>(null);
	const [pending, setPending] = useState(false);

	async function submit(e: React.FormEvent) {
		e.preventDefault();
		const trimmed = name.trim().replace(/\s+/g, " ");
		if (trimmed.length < 2) return setError(t("nameError"));
		if (coverage && trimmed === current) return onOpenChange(false);
		setPending(true);
		try {
			const saved = await api<CoverageOption>(coverage ? `/coverages/${coverage.id}` : "/coverages", {
				method: coverage ? "PATCH" : "POST",
				body: JSON.stringify({ name: trimmed }),
			});
			toast.success(t(coverage ? "renamed" : "added", { name: coverageLabel(saved.name, common) }));
			onOpenChange(false);
			refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : settings("saveError"));
		} finally {
			setPending(false);
		}
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<form onSubmit={submit} noValidate className="grid gap-4">
					<DialogHeader>
						<DialogTitle>{coverage ? t("renameTitle", { name: current }) : t("newTitle")}</DialogTitle>
						{coverage && <DialogDescription>{t("renameHint")}</DialogDescription>}
					</DialogHeader>
					<Field data-invalid={!!error}>
						<FieldLabel htmlFor="coverage-name">{t("name")}</FieldLabel>
						<Input
							id="coverage-name"
							autoFocus
							maxLength={COVERAGE_NAME_MAX}
							placeholder={t("namePlaceholder")}
							aria-invalid={!!error}
							value={name}
							onChange={(e) => {
								setName(e.target.value);
								setError(null);
							}}
						/>
						<FieldError errors={[error ? { message: error } : undefined]} />
					</Field>
					<DialogFooter>
						<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
							{settings("cancel")}
						</Button>
						<Button type="submit" disabled={pending}>
							{pending && <IconSpinner className="animate-spin" />} {settings("save")}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

/** Off the list only: files that use it keep the name as written. */
function RemoveCoverageDialog({
	coverage,
	onOpenChange,
}: {
	coverage: ManagedCoverage | null;
	onOpenChange: (open: boolean) => void;
}) {
	const t = useTranslations("settings.coverages");
	const settings = useTranslations("settings.common");
	const common = useTranslations("common");
	const name = coverage ? coverageLabel(coverage.name, common) : "";
	const refresh = useRefresh();
	const [pending, setPending] = useState(false);

	async function remove() {
		if (!coverage) return;
		setPending(true);
		try {
			await api(`/coverages/${coverage.id}`, { method: "DELETE" });
			toast.success(t("deleted", { name }));
			onOpenChange(false);
			refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : settings("error"));
		} finally {
			setPending(false);
		}
	}

	return (
		<Dialog open={coverage !== null} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>{t("deleteTitle", { name })}</DialogTitle>
					<DialogDescription>
						{t("deleteHint")}
						{coverage && coverage.patients > 0 && (
							<span className="text-foreground mt-2 block font-medium">
								{t("deleteKeep", { count: coverage.patients })}
							</span>
						)}
					</DialogDescription>
				</DialogHeader>
				<DialogFooter>
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						{settings("cancel")}
					</Button>
					<Button variant="destructive" disabled={pending} onClick={remove}>
						{pending && <IconSpinner className="animate-spin" />} {t("delete")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
