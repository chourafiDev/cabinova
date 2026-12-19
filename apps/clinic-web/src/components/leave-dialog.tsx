"use client";

import { useTranslations } from "next-intl";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";

/**
 * « Quitter sans enregistrer ? » before a sheet closes (a click outside, Escape
 * or ✕). « Rester » holds the focus: Enter never throws the typing away.
 */
export function LeaveDialog({
	open,
	onStay,
	onLeave,
	title,
	hint,
	leave,
}: {
	open: boolean;
	onStay: () => void;
	onLeave: () => void;
	/** Defaults: « Quitter sans enregistrer ? », « Les informations saisies seront perdues. », « Quitter ». */
	title?: string;
	hint?: string | null;
	leave?: string;
}) {
	const t = useTranslations("patients.sheet");
	const stay = useRef<HTMLButtonElement>(null);
	const description = hint === undefined ? t("leaveHint") : hint;
	return (
		<Dialog open={open} onOpenChange={(next) => !next && onStay()}>
			<DialogContent
				className="sm:max-w-md"
				showCloseButton={false}
				onOpenAutoFocus={(e) => {
					e.preventDefault();
					stay.current?.focus();
				}}
			>
				<DialogHeader>
					<DialogTitle>{title ?? t("leaveTitle")}</DialogTitle>
					{description && <DialogDescription>{description}</DialogDescription>}
				</DialogHeader>
				<DialogFooter>
					<Button type="button" variant="outline" className="text-destructive hover:text-destructive" onClick={onLeave}>
						{leave ?? t("leave")}
					</Button>
					<Button ref={stay} type="button" onClick={onStay}>
						{t("stay")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
