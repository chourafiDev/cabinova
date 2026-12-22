"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconSpinner, IconTrash, IconWarning } from "@/components/icons";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";

/** Confirms archiving (with its motif, required) or restoring a file. Records are never deleted. `onDone` refreshes the views. */
export function ArchiveDialog({
	open,
	onOpenChange,
	patientId,
	archived,
	name,
	onDone,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	patientId: string;
	archived: boolean;
	name: string;
	onDone: () => void;
}) {
	const [pending, setPending] = useState(false);
	const [reason, setReason] = useState("");
	const [tried, setTried] = useState(false);
	const t = useTranslations("patients.archive");
	const missing = !archived && reason.trim().length < 3;

	const run = async () => {
		setTried(true);
		if (missing) return;
		setPending(true);
		try {
			await api(`/patients/${patientId}/${archived ? "restore" : "archive"}`, {
				method: "POST",
				...(!archived && { body: JSON.stringify({ reason: reason.trim() }) }),
			});
			setReason("");
			setTried(false);
			toast.success(archived ? t("restored") : t("archived"));
			onOpenChange(false);
			onDone();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("error"));
		} finally {
			setPending(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>{archived ? t("restoreTitle", { name }) : t("archiveTitle", { name })}</DialogTitle>
					<DialogDescription>
						{archived ? t("restoreHint") : t("archiveHint")}
					</DialogDescription>
				</DialogHeader>
				{!archived && (
					<div className="grid gap-1.5">
						<Label htmlFor="archive-reason">
							{t("reason")} <span className="text-destructive">*</span>
						</Label>
						<Textarea
							id="archive-reason"
							value={reason}
							onChange={(e) => setReason(e.target.value)}
							placeholder={t("reasonPlaceholder")}
							maxLength={300}
							rows={3}
							aria-invalid={tried && missing}
							autoFocus
						/>
						{tried && missing && <p className="text-destructive text-xs">{t("reasonRequired")}</p>}
					</div>
				)}
				<DialogFooter>
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						{t("cancel")}
					</Button>
					<Button onClick={run} disabled={pending}>
						{pending && <IconSpinner className="animate-spin" />} {archived ? t("restore") : t("archive")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

/**
 * Permanent deletion, for the responsible doctor: everything about the
 * patient goes (visits, dossier, documents, payments), confirmed with their
 * own password. Archiving stays the usual way out.
 */
export function PurgeDialog({
	open,
	onOpenChange,
	patientId,
	name,
	onDone,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	patientId: string;
	name: string;
	onDone: () => void;
}) {
	const t = useTranslations("patients.purge");
	const [password, setPassword] = useState("");
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const change = (next: boolean) => {
		if (pending) return;
		if (!next) {
			setPassword("");
			setError(null);
		}
		onOpenChange(next);
	};
	const run = async () => {
		if (!password) {
			setError(t("passwordRequired"));
			return;
		}
		setPending(true);
		setError(null);
		try {
			await api(`/patients/${patientId}/purge`, { method: "POST", body: JSON.stringify({ password }) });
			toast.success(t("done", { name }));
			setPassword("");
			onOpenChange(false);
			onDone();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("error"));
		} finally {
			setPending(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={change}>
			<DialogContent className="sm:max-w-xl">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<span className="bg-destructive/10 text-destructive flex size-8 shrink-0 items-center justify-center rounded-lg">
							<IconTrash className="size-4" />
						</span>
						{t("title", { name })}
					</DialogTitle>
					<DialogDescription>{t("hint")}</DialogDescription>
				</DialogHeader>
				<div className="border-destructive/30 bg-destructive/5 text-destructive grid gap-1 rounded-lg border p-3 text-sm">
					<p className="flex items-center gap-1.5 font-medium">
						<IconWarning className="size-4 shrink-0" /> {t("irreversible")}
					</p>
					<p className="text-destructive/90 text-xs">{t("what")}</p>
				</div>
				<form
					id="purge-form"
					className="grid gap-1.5"
					onSubmit={(e) => {
						e.preventDefault();
						void run();
					}}
				>
					<Label htmlFor="purge-password">{t("password")}</Label>
					<PasswordInput
						id="purge-password"
						value={password}
						onChange={(e) => {
							setPassword(e.target.value);
							setError(null);
						}}
						autoComplete="current-password"
						aria-invalid={!!error}
						autoFocus
					/>
					{error ? (
						<p className="text-destructive text-xs">{error}</p>
					) : (
						<p className="text-muted-foreground text-xs">{t("passwordHint")}</p>
					)}
				</form>
				<DialogFooter>
					<Button variant="outline" onClick={() => change(false)} disabled={pending}>
						{t("cancel")}
					</Button>
					<Button type="submit" form="purge-form" variant="destructive" disabled={pending || !password}>
						{pending ? <IconSpinner className="animate-spin" /> : <IconTrash />} {t("confirm")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
