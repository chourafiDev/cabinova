"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { useCurrentUser } from "@/components/current-user";
import { IconBellRing, IconClose } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import { ALERT_POLL_MS, ALERTS_KEY, type StaffAlert } from "@/lib/chat";
import { playChime } from "@/lib/chime";
import { initials } from "@/lib/format";
import { useFormat } from "@/lib/use-format";

/**
 * The front desk's side of the quick messages: each one a card bottom-start
 * (the chat button is bottom-end), with the doctor who sent it, the message
 * and a sound, until "Compris". The page stays usable behind it.
 */
export function StaffAlerts() {
	const user = useCurrentUser();
	const t = useTranslations("chat.quick");
	const tc = useTranslations("common");
	const format = useFormat();
	const queryClient = useQueryClient();
	const alerts = useQuery({
		queryKey: ALERTS_KEY,
		queryFn: () => api<StaffAlert[]>("/chat/alerts/pending"),
		refetchInterval: ALERT_POLL_MS,
		refetchIntervalInBackground: true,
		// Only secretaries receive them.
		enabled: user.role === "secretary",
	});

	// A sound for each message not shown before (not again on every poll).
	const heard = useRef<Set<string> | null>(null);
	useEffect(() => {
		if (!alerts.data) return;
		const ids = alerts.data.map((a) => a.id);
		// The first answer after loading the page: no sound for what was already waiting.
		const fresh = heard.current ? ids.filter((id) => !heard.current!.has(id)) : [];
		heard.current = new Set(ids);
		if (fresh.length) playChime();
	}, [alerts.data]);

	const acknowledge = (id: string) => {
		queryClient.setQueryData<StaffAlert[]>(ALERTS_KEY, (list) => list?.filter((a) => a.id !== id));
		void api(`/chat/alerts/${id}/seen`, { method: "POST" }).catch(() => undefined);
	};

	const list = alerts.data ?? [];
	if (list.length === 0) return null;
	// The newest at the bottom, nearest the corner; at most three, then a count.
	const shown = list.slice(-3);
	const hidden = list.length - shown.length;

	return (
		<div className="pointer-events-none fixed start-5 bottom-24 z-50 flex w-[min(360px,calc(100vw-2.5rem))] flex-col gap-2">
			{hidden > 0 && (
				<p className="bg-background/90 text-muted-foreground pointer-events-auto self-start rounded-full border px-2.5 py-0.5 text-xs shadow-sm">
					{t("more", { count: hidden })}
				</p>
			)}
			{shown.map((alert) => (
				<section
					key={alert.id}
					role="alert"
					aria-label={t("from", { name: alert.sender.name })}
					className="bg-highlight text-white animate-in fade-in slide-in-from-bottom-4 slide-in-from-start-4 pointer-events-auto overflow-hidden rounded-xl border border-highlight shadow-xl duration-300"
				>
					<div className="grid gap-3 p-4">
						<header className="flex items-center gap-3 pb-3 border-b border-dashed border-white/40">
							<span className="flex size-10 bg-white/15 text-white shrink-0 items-center justify-center rounded-full text-sm font-semibold">
								{initials(alert.sender.name)}
							</span>
							<div className="grid min-w-0 flex-1">
								<p className="truncate text-sm font-semibold">{alert.sender.name}</p>
								<p className="flex min-w-0 gap-1 text-xs text-white/80">
									<span className="truncate">
										{tc(`roles.${alert.sender.role}` as "roles.doctor")}
									</span>
									<span className="shrink-0">· {format.clock(alert.createdAt)}</span>
								</p>
							</div>
							<Button
								variant="ghost"
								size="icon-sm"
								className="-me-1 text-white hover:text-white -mt-1 self-start hover:bg-white/15"
								aria-label={t("dismiss")}
								onClick={() => acknowledge(alert.id)}
							>
								<IconClose />
							</Button>
						</header>
						<p className="flex items-start gap-2 text-base leading-snug font-medium">
							<IconBellRing className="mt-0.5 size-5 shrink-0" />
							{t(`messages.${alert.kind}`)}
						</p>
						<Button
							size="sm"
							variant="secondary"
							className="text-highlight justify-self-end bg-white hover:bg-white/90"
							onClick={() => acknowledge(alert.id)}>
							{t("ok")}
						</Button>
					</div>
				</section>
			))}
		</div>
	);
}
