"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconSpinner } from "@/components/icons";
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
