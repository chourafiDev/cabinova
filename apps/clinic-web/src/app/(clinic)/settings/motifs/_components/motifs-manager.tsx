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
import { APPOINTMENT_MOTIFS_KEY, type AppointmentMotif, type ManagedMotif, MOTIF_NAME_MAX } from "@/lib/appointments";
import { SettingsCard, SHEET_LIST } from "../../_components/settings-card";

/** The booking form's motifs: added here or on the fly when booking, renamed or removed here. */
export function MotifsManager({ motifs }: { motifs: ManagedMotif[] }) {
	const t = useTranslations("settings.motifs");
	// Kept while the dialog closes (no flash of the other title); n remounts it on each opening.
	const [dialog, setDialog] = useState<{ source: ManagedMotif | null; open: boolean; n: number }>({
		source: null,
		open: false,
		n: 0,
	});
	const edit = (source: ManagedMotif | null) => setDialog((d) => ({ source, open: true, n: d.n + 1 }));
	const [removing, setRemoving] = useState<ManagedMotif | null>(null);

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
				{motifs.length === 0 ? (
					<p className="text-muted-foreground rounded-lg border border-dashed p-4 text-center text-sm">{t("empty")}</p>
				) : (
					<ul className={SHEET_LIST}>
						{motifs.map((s) => (
							<li key={s.id} className="flex items-center gap-3 px-5 py-2">
								<span className="min-w-0 flex-1 truncate text-sm font-medium">{s.name}</span>
								<span className="text-muted-foreground shrink-0 text-xs">{t("appointments", { count: s.appointments })}</span>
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

			<MotifDialog
				key={dialog.n}
				source={dialog.source}
				open={dialog.open}
				onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
			/>
			<RemoveMotifDialog source={removing} onOpenChange={(o) => !o && setRemoving(null)} />
		</>
	);
}

/** After a change: this page and the booking form's list. */
function useRefresh() {
	const router = useRouter();
	const queryClient = useQueryClient();
	return () => {
		router.refresh();
		void queryClient.invalidateQueries({ queryKey: APPOINTMENT_MOTIFS_KEY });
	};
}

function MotifDialog({
	source,
	open,
	onOpenChange,
}: {
	source: ManagedMotif | null;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const t = useTranslations("settings.motifs");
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
			const saved = await api<AppointmentMotif>(source ? `/appointment-motifs/${source.id}` : "/appointment-motifs", {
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
						<FieldLabel htmlFor="motif-name">{t("name")}</FieldLabel>
						<Input
							id="motif-name"
							autoFocus
							maxLength={MOTIF_NAME_MAX}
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

/** Off the list only: appointments booked with it keep it as written. */
function RemoveMotifDialog({
	source,
	onOpenChange,
}: {
	source: ManagedMotif | null;
	onOpenChange: (open: boolean) => void;
}) {
	const t = useTranslations("settings.motifs");
	const settings = useTranslations("settings.common");
	const refresh = useRefresh();
	const [pending, setPending] = useState(false);

	async function remove() {
		if (!source) return;
		setPending(true);
		try {
			await api(`/appointment-motifs/${source.id}`, { method: "DELETE" });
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
						{source && source.appointments > 0 && (
							<span className="text-foreground mt-2 block font-medium">
								{t("deleteKeep", { count: source.appointments })}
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
