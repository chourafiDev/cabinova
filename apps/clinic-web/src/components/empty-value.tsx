"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export type EmptyKind = "notProvided" | "unknown" | "notRecorded" | "noReason" | "notComputed" | "notBilled" | "noData" | "firstValue" | "notCollected";

/**
 * In place of a missing value (never "—"): a short muted word saying why,
 * e.g. "Non renseigné". Strings (inside a sentence) use common.empty directly.
 */
export function EmptyValue({ kind = "notProvided", className }: { kind?: EmptyKind; className?: string }) {
	const t = useTranslations("common.empty");
	return <span className={cn("text-muted-foreground text-xs font-normal", className)}>{t(kind)}</span>;
}
