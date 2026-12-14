"use client";

import { formatDistanceToNow } from "date-fns";
import { arMA, fr } from "date-fns/locale";
import { useLocale, useTranslations } from "next-intl";
import { type AppIcon, IconCalendarAdd, IconShieldCheck, IconUserAdd, IconWallet } from "@/components/icons";
import { useFormat } from "@/lib/use-format";

export type Notification = {
	id: string;
	kind: "patient" | "appointment" | "payment" | "mutuelle";
	title: string;
	body: string | null;
	/** Absent on notifications written before they were translated. */
	code: string | null;
	params: Record<string, string | number | null> | null;
	href: string | null;
	readAt: string | null;
	createdAt: string;
};
export type NotificationKind = Notification["kind"];
export const NOTIFICATION_KINDS: NotificationKind[] = ["patient", "appointment", "payment", "mutuelle"];
/** The bell's list; the page's queries start with it too, so one invalidation refreshes both. */
export const NOTIFICATIONS_KEY = ["notifications"] as const;

export const NOTIFICATION_ICONS: Record<Notification["kind"], AppIcon> = {
	patient: IconUserAdd,
	appointment: IconCalendarAdd,
	payment: IconWallet,
	mutuelle: IconShieldCheck,
};

/** A notification's line in the reader's language, its detail, and how long ago. */
export function useNotificationText() {
	const t = useTranslations("common.notifications");
	const dateLocale = useLocale() === "ar" ? arMA : fr;
	const format = useFormat();
	const titleOf = (n: Notification) =>
		n.code && t.has(`codes.${n.code}`)
			? t(
					`codes.${n.code}`,
					(n.params ?? {}) as Record<string, string | number>,
				)
			: n.title;
	/** The second line: when (appointment), how much (payment), or who did it. */
	const detailOf = ({ kind, params, body }: Notification) => {
		if (kind === "appointment" && typeof params?.time === "string") {
			if (params.walkIn) return t("walkIn");
			const date = format.date(`${params.day}T12:00:00Z`, { weekday: "long", month: "long", year: undefined });
			return t("appointmentOn", { date, time: params.time });
		}
		if (kind === "payment" && typeof params?.amount === "number") return format.mad(params.amount);
		if (typeof params?.by === "string" && params.by) return t("by", { name: params.by });
		return body;
	};
	const ago = (n: Notification) => formatDistanceToNow(new Date(n.createdAt), { locale: dateLocale, addSuffix: true });
	return { titleOf, detailOf, ago };
}
