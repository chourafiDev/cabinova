"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconEdit, IconMore, IconPlus, IconSpinner, IconTrash } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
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
import { type CustomSource, type ManagedSource, PATIENT_SOURCES, PATIENT_SOURCES_KEY, SOURCE_NAME_MAX } from "@/lib/patients";
import { SettingsCard, SHEET_LIST } from "../../_components/settings-card";

/** Owner: the Source answers the cabinet added, then the built-in ones for reference. */
export function SourcesManager({ sources }: { sources: ManagedSource[] }) {
	const t = useTranslations("settings.sources");
	const common = useTranslations("common");
	// Kept while the dialog closes (no flash of the other title); n remounts it on each opening.
	const [dialog, setDialog] = useState<{ source: ManagedSource | null; open: boolean; n: number }>({
		source: null,
		open: false,
		n: 0,
	});
	const edit = (source: ManagedSource | null) => setDialog((d) => ({ source, open: true, n: d.n + 1 }));
	const [removing, setRemoving] = useState<ManagedSource | null>(null);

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
				{sources.length === 0 ? (
					<p className="text-muted-foreground rounded-lg border border-dashed p-4 text-center text-sm">{t("empty")}</p>
				) : (
					<ul className={SHEET_LIST}>
						{sources.map((s) => (
							<li key={s.id} className="flex items-center gap-3 px-5 py-2">
								<span className="min-w-0 flex-1 truncate text-sm font-medium">{s.name}</span>
								<span className="text-muted-foreground shrink-0 text-xs">{t("patients", { count: s.patients })}</span>
								<DropdownMenu>
									<DropdownMenuTrigger asChild>
										<Button variant="ghost" size="icon" className="size-8" aria-label={t("actionsFor", { name: s.name })}>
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

			<SettingsCard title={t("builtInTitle")} description={t("builtInHint")}>
				<div className="flex flex-wrap gap-2">
					{PATIENT_SOURCES.map((key) => (
						<Badge key={key} variant="outline" className="font-normal">
							{common(`source.${key}`)}
						</Badge>
					))}
				</div>
			</SettingsCard>

			<SourceDialog
				key={dialog.n}
				source={dialog.source}
				open={dialog.open}
				onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
			/>
			<RemoveSourceDialog source={removing} onOpenChange={(o) => !o && setRemoving(null)} />
		</>
	);
}

/** After a change: this page and the patient form's list. */
function useRefresh() {
	const router = useRouter();
	const queryClient = useQueryClient();
	return () => {
		router.refresh();
		void queryClient.invalidateQueries({ queryKey: PATIENT_SOURCES_KEY });
	};
}

function SourceDialog({
	source,
	open,
	onOpenChange,
}: {
	source: ManagedSource | null;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const t = useTranslations("settings.sources");
	const settings = useTranslations("settings.common");
	const refresh = useRefresh();
	const [name, setName] = useState(source?.name ?? "");
	const [error, setError] = useState<string | null>(null);
	const [pending, setPending] = useState(false);

	async function submit(e: React.FormEvent) {
		e.preventDefault();
		const trimmed = name.trim().replace(/\s+/g, " ");
		if (trimmed.length < 2) return setError(t("nameError"));
		if (source && trimmed === source.name) return onOpenChange(false);
		setPending(true);
		try {
			const saved = await api<CustomSource>(source ? `/patient-sources/${source.id}` : "/patient-sources", {
				method: source ? "PATCH" : "POST",
				body: JSON.stringify({ name: trimmed }),
			});
			toast.success(t(source ? "renamed" : "added", { name: saved.name }));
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
						<DialogTitle>{source ? t("renameTitle", { name: source.name }) : t("newTitle")}</DialogTitle>
						{source && <DialogDescription>{t("renameHint")}</DialogDescription>}
					</DialogHeader>
					<Field data-invalid={!!error}>
						<FieldLabel htmlFor="source-name">{t("name")}</FieldLabel>
						<Input
							id="source-name"
							autoFocus
							maxLength={SOURCE_NAME_MAX}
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
function RemoveSourceDialog({
	source,
	onOpenChange,
}: {
	source: ManagedSource | null;
	onOpenChange: (open: boolean) => void;
}) {
	const t = useTranslations("settings.sources");
	const settings = useTranslations("settings.common");
	const refresh = useRefresh();
	const [pending, setPending] = useState(false);

	async function remove() {
		if (!source) return;
		setPending(true);
		try {
			await api(`/patient-sources/${source.id}`, { method: "DELETE" });
			toast.success(t("deleted", { name: source.name }));
			onOpenChange(false);
			refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : settings("error"));
		} finally {
			setPending(false);
		}
	}

	return (
		<Dialog open={source !== null} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>{t("deleteTitle", { name: source?.name ?? "" })}</DialogTitle>
					<DialogDescription>
						{t("deleteHint")}
						{source && source.patients > 0 && (
							<span className="text-foreground mt-2 block font-medium">
								{t("deleteKeep", { count: source.patients })}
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
