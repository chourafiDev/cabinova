"use client";

import { useTranslations } from "next-intl";
import { IconEdit } from "@/components/icons";
import { Button } from "@/components/ui/button";

/** The text of a rich-text body, on one line (the folded form's preview). */
const plain = (html: string) =>
	html
		.replace(/<[^>]+>/g, " ")
		.replace(/&nbsp;/g, " ")
		.replace(/\s+/g, " ")
		.trim();

/**
 * A finished form of the visit (certificat, bilan) folded to one line once
 * another is opened: what it is, the start of its text, « Modifier » to open
 * it again. The form stays mounted under it: « Terminer » still delivers it.
 */
export function FoldedForm({
	icon: Icon,
	title,
	body,
	onOpen,
	remove,
}: {
	icon: React.ComponentType<{ className?: string }>;
	title: string;
	body: string;
	onOpen: () => void;
	/** The form's own « Retirer » button. */
	remove?: React.ReactNode;
}) {
	const t = useTranslations("dossier.folded");
	const text = plain(body);
	return (
		// On grey: done, folded, apart from the form being written.
		<section className="bg-muted min-w-0 overflow-hidden rounded-xl border">
			<header className="flex min-h-11 min-w-0 items-center gap-x-2 gap-y-1 px-3 py-1.5 [&_button[data-slot=button]:hover]:bg-background">
				<Icon className="text-muted-foreground size-4 shrink-0" />
				<button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-baseline gap-2 text-start">
					<h2 className="shrink-0 text-sm font-medium">{title}</h2>
					{text && <span className="text-muted-foreground min-w-0 flex-1 truncate text-xs">{text}</span>}
				</button>
				<Button type="button" variant="ghost" size="sm" className="h-7 shrink-0 font-normal" onClick={onOpen}>
					<IconEdit /> {t("open")}
				</Button>
				{remove}
			</header>
		</section>
	);
}
