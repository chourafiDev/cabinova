"use client";

import { HEADER_CONTROL } from "./header-style";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import Link from "next/link";
import { IconBell, IconCheckDouble } from "@/components/icons";
import {
	NOTIFICATION_ICONS,
	NOTIFICATIONS_KEY,
	type Notification,
	useNotificationText,
} from "@/components/notifications";
import { Button } from "@/components/ui/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type Inbox = { data: Notification[]; unread: number };

const KEY = NOTIFICATIONS_KEY;
const POLL_MS = 60_000;

/** The header's bell: what needs this person's attention, checked every minute. */
export function NotificationBell() {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const t = useTranslations("common.notifications");
	const { titleOf, detailOf, ago } = useNotificationText();
	const { data } = useQuery({
		queryKey: KEY,
		queryFn: () => api<Inbox>("/notifications"),
		refetchInterval: POLL_MS,
	});
	const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });
	/** Read at once on screen; the next refresh says what the server kept. */
	const markRead = (ids: string[] | "all") => {
		const now = new Date().toISOString();
		queryClient.setQueryData<Inbox>(KEY, (inbox) => {
			if (!inbox) return inbox;
			const data = inbox.data.map((n) =>
				!n.readAt && (ids === "all" || ids.includes(n.id))
					? { ...n, readAt: now }
					: n,
			);
			const marked = data.filter((n, i) => n !== inbox.data[i]).length;
			return {
				data,
				unread: ids === "all" ? 0 : Math.max(0, inbox.unread - marked),
			};
		});
	};
	const readAll = useMutation({
		mutationFn: () => api("/notifications/read", { method: "POST" }),
		onMutate: () => markRead("all"),
		onSettled: refresh,
	});
	const unread = data?.unread ?? 0;

	const select = (n: Notification) => {
		setOpen(false);
		if (!n.readAt) {
			markRead([n.id]);
			void api(`/notifications/${n.id}/read`, { method: "POST" }).then(
				refresh,
				refresh,
			);
		}
		if (n.href) router.push(n.href);
	};

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button
					variant="outline"
					size="icon"
					className={`relative size-9 ${HEADER_CONTROL}`}
					aria-label={unread ? t("unread", { count: unread }) : t("title")}
				>
					<IconBell />
					{unread > 0 && (
						<span className="bg-brand ring-sidebar absolute -end-1 -top-1 text-white ring-2 flex h-[18px] w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-semibold tabular-nums">
							{unread > 9 ? "9+" : unread}
						</span>
					)}
				</Button>
			</PopoverTrigger>
			<PopoverContent
				align="end"
				className="w-[min(24rem,calc(100vw-2rem))] gap-0 p-0"
			>
				<header className="flex items-center justify-between gap-2 border-b px-4 py-2.5">
					<h2 className="font-semibold">{t("title")}</h2>
					{unread > 0 && (
						<Button
							size="sm"
							variant="ghost"
							className="-me-2 h-7"
							disabled={readAll.isPending}
							onClick={() => readAll.mutate()}
						>
							<IconCheckDouble /> {t("readAll")}
						</Button>
					)}
				</header>
				{data?.data.length ? (
					<ul className="max-h-[26rem] divide-y overflow-y-auto">
						{data.data.map((n) => {
							const Icon = NOTIFICATION_ICONS[n.kind];
							return (
								<li key={n.id}>
									<button
										type="button"
										onClick={() => select(n)}
										className={cn(
											"hover:bg-muted/60 flex w-full items-start gap-3 px-4 py-3 text-start",
											!n.readAt && "bg-primary/5",
										)}
									>
										<span className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-lg">
											<Icon className="size-4" />
										</span>
										<span className="grid min-w-0 flex-1 gap-0.5">
											<span
												className={cn("text-sm", !n.readAt && "font-medium")}
											>
												{titleOf(n)}
											</span>
											<span className="text-muted-foreground text-xs">
												{[detailOf(n), ago(n)]
													.filter(Boolean)
													.join(" · ")}
											</span>
										</span>
										{!n.readAt && (
											<span
												className="bg-primary mt-1.5 size-2 shrink-0 rounded-full"
												aria-label={t("unreadDot")}
											/>
										)}
									</button>
								</li>
							);
						})}
					</ul>
				) : (
					<p className="text-muted-foreground px-4 py-10 text-center text-sm">
						{t("empty")}
					</p>
				)}
				<footer className="border-t p-1.5">
					<Button asChild variant="ghost" size="sm" className="w-full">
						<Link href="/notifications" onClick={() => setOpen(false)}>
							{t("seeAll")}
						</Link>
					</Button>
				</footer>
			</PopoverContent>
		</Popover>
	);
}
