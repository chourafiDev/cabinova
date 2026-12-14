"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export type EmptyKind = "notProvided" | "notProvidedFem" | "unknown" | "notRecorded" | "noReason" | "notComputed" | "notBilled" | "noData" | "firstValue" | "notCollected";

/**
 * In place of a missing value (never "—"): a short muted word saying why,
 * e.g. "Non renseigné" (in a dashed pill, italic). Strings (inside a sentence)
 * use common.empty directly. `notProvidedFem`: « Non renseignée » (une source, une adresse).
 */
export function EmptyValue({ kind = "notProvided", className }: { kind?: EmptyKind; className?: string }) {
	const t = useTranslations("common.empty");
	// « Non renseigné(e) » reads as a blank to fill: italic, in a dashed pill, the same everywhere.
	const blank = kind === "notProvided" || kind === "notProvidedFem";
	return (
		<span
			className={cn(
				"text-muted-foreground text-xs font-normal",
				blank && "inline-flex items-center rounded-full border border-dashed px-2 py-0.5 leading-none whitespace-nowrap italic",
				className,
			)}
		>
			{t(kind)}
		</span>
	);
}
