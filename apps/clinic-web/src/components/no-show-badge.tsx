"use client";

import { Notice } from "@/components/notice";
import { useTranslations } from "next-intl";
import { IconCalendarRemove, IconWarning } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** From this many missed appointments, a patient is flagged: confirm their bookings. */
export const NO_SHOW_RISK = 4;

/**
 * "Risque" next to a patient who often misses appointments, wherever the
 * desk books or welcomes them. Nothing below the threshold.
 */
export function NoShowBadge({ count, className }: { count: number | undefined; className?: string }) {
	const t = useTranslations("common.noShowRisk");
	if (!count || count < NO_SHOW_RISK) return null;
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<Badge variant="destructive" className={cn("cursor-default align-middle", className)} tabIndex={0}>
					<IconCalendarRemove /> {t("label")}
				</Badge>
			</TooltipTrigger>
			<TooltipContent>{t("tooltip", { count })}</TooltipContent>
		</Tooltip>
	);
}

/** Under a chosen patient while booking: why they're flagged, and what to do about it. */
export function NoShowNote({ count }: { count: number | undefined }) {
	const t = useTranslations("common.noShowRisk");
	if (!count || count < NO_SHOW_RISK) return null;
	return (
		<Notice tone="danger" size="sm" role="note" icon={IconWarning} title={t("noteTitle", { count })}>
			{t("noteAdvice")}
		</Notice>
	);
}
