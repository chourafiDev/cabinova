import { useTranslations } from "next-intl";
import { StatusPill } from "@/components/status-pill";
import { cn } from "@/lib/utils";

/** « Archivé » beside a patient found by a search (archived files come after the active ones). */
export function ArchivedBadge({ archivedAt, className }: { archivedAt: string | null | undefined; className?: string }) {
	const t = useTranslations("patients.details");
	if (!archivedAt) return null;
	return (
		<StatusPill tone="warning" dot={false} className={cn("shrink-0", className)}>
			{t("archived")}
		</StatusPill>
	);
}
