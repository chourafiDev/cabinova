"use client";

import { useTranslations } from "next-intl";
import { SidebarMenuBadge } from "@/components/ui/sidebar";
import type { Appointment, AppointmentStatus } from "@/lib/appointments";
import { useToday } from "../appointments/_components/use-today";

/** What each Agenda entry of the sidebar counts among today's appointments. */
const COUNTED: Record<string, readonly AppointmentStatus[]> = {
	// The board's columns.
	board: ["scheduled", "confirmed", "arrived", "in_consultation", "completed"],
	waiting: ["arrived"],
	seen: ["completed"],
	// Every appointment of the day, cancelled ones aside.
	dayList: ["scheduled", "confirmed", "arrived", "in_consultation", "completed", "no_show"],
	// Still to come today.
	calendar: ["scheduled", "confirmed"],
};

export const hasAgendaBadge = (key: string) => key in COUNTED;

/**
 * Today's count beside an Agenda entry, in the warning colour. Shares the
 * agenda's query (refreshed every 30 s), so it costs no extra request.
 */
export function AgendaBadge({ item }: { item: string }) {
	const t = useTranslations("nav.badges");
	const { data } = useToday();
	const statuses = COUNTED[item];
	const count = (data ?? []).filter((a: Appointment) => statuses.includes(a.status)).length;
	if (!count) return null;
	return (
		<SidebarMenuBadge className="bg-warning! text-[var(--ink)]! text-[10px] rounded-md font-medium" aria-label={t(item, { count })}>
			{count > 99 ? "99+" : count}
		</SidebarMenuBadge>
	);
}
