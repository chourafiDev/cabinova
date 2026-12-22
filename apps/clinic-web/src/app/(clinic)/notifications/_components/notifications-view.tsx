"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { isToday, isYesterday, parseISO } from "date-fns";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
	NOTIFICATION_ICONS,
	NOTIFICATION_KINDS,
	NOTIFICATIONS_KEY,
	type Notification,
	type NotificationKind,
	useNotificationText,
} from "@/components/notifications";
import { IconBell, IconCheckDouble, IconSpinner } from "@/components/icons";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api-client";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { CabinovaMascot } from "@/components/cabinova-mascot";

const PAGE_SIZE = 30;
type Page = { data: Notification[]; total: number; unread: number };

/**
 * Every notification kept (90 days), newest first and grouped by day: all or
 * unread only, one kind or all. A click marks it read and opens what it's about.
 */
export function NotificationsView() {
	const t = useTranslations("common.notifications");
	const page = useTranslations("common.notifications.page");
	const router = useRouter();
	const queryClient = useQueryClient();
	const format = useFormat();
	const { titleOf, detailOf, ago } = useNotificationText();
	const [unreadOnly, setUnreadOnly] = useState(false);
	const [kind, setKind] = useState<NotificationKind | "all">("all");

	const query = useInfiniteQuery({
		queryKey: [...NOTIFICATIONS_KEY, "page", kind, unreadOnly],
		queryFn: ({ pageParam }) =>
			api<Page>(
				`/notifications/all?${new URLSearchParams({
					page: String(pageParam),
					pageSize: String(PAGE_SIZE),
					...(kind !== "all" && { kind }),
					...(unreadOnly && { unread: "true" }),
				})}`,
			),
		initialPageParam: 1,
		getNextPageParam: (last, all) => (all.length * PAGE_SIZE < last.total ? all.length + 1 : undefined),
	});
	const items = query.data?.pages.flatMap((p) => p.data) ?? [];
	const first = query.data?.pages[0];
	const unread = first?.unread ?? 0;
	const refresh = () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });

	const readAll = useMutation({
		mutationFn: () => api("/notifications/read", { method: "POST" }),
		onSettled: refresh,
	});
	const open = (n: Notification) => {
		if (!n.readAt) void api(`/notifications/${n.id}/read`, { method: "POST" }).then(refresh, refresh);
		if (n.href) router.push(n.href);
	};

	// Grouped by day: Aujourd'hui, Hier, then the date.
	const dayOf = (iso: string) => {
		const d = parseISO(iso);
		if (isToday(d)) return page("today");
		if (isYesterday(d)) return page("yesterday");
		return format.date(iso, { weekday: "long", month: "long" });
	};
	const groups: { day: string; items: Notification[] }[] = [];
	for (const n of items) {
		const day = dayOf(n.createdAt);
		if (groups.at(-1)?.day === day) groups.at(-1)!.items.push(n);
		else groups.push({ day, items: [n] });
	}

	return (
		<div className="grid w-full gap-4">
			<header className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex items-center gap-3">
					<span className="bg-brand flex size-9 text-white items-center justify-center rounded-full">
						<IconBell className="size-4" />
					</span>
					<div>
						<h1 className="text-lg leading-tight font-semibold">{t("title")}</h1>
						<p className="text-muted-foreground text-sm">
							{first ? page("summary", { count: unread }) : page("hint")}
						</p>
					</div>
				</div>
				{unread > 0 && (
					<Button variant="outline" size="sm" disabled={readAll.isPending} onClick={() => readAll.mutate()}>
						{readAll.isPending ? <IconSpinner className="animate-spin" /> : <IconCheckDouble />} {t("readAll")}
					</Button>
				)}
			</header>

			<section className={FRAME}>
				<div className={cn(FRAME_HEADER, "flex-wrap")}>
					<Tabs value={unreadOnly ? "unread" : "all"} onValueChange={(v) => setUnreadOnly(v === "unread")}>
						<TabsList>
							<TabsTrigger value="all" className="px-3">
								{page("all")}
							</TabsTrigger>
							<TabsTrigger value="unread" className="px-3">
								{page("unreadOnly")}
								{unread > 0 && (
									<span className="bg-primary text-primary-foreground rounded-full px-1.5 text-xs font-semibold tabular-nums">
										{unread}
									</span>
								)}
							</TabsTrigger>
						</TabsList>
					</Tabs>
					<Select value={kind} onValueChange={(v) => setKind(v as NotificationKind | "all")}>
						<SelectTrigger className="h-9 w-auto min-w-48" aria-label={page("kind")}>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="all">{page("allKinds")}</SelectItem>
							{NOTIFICATION_KINDS.map((k) => (
								<SelectItem key={k} value={k}>
									{page(`kinds.${k}`)}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
				<div className={SHEET}>
					{query.isPending ? (
						<div className="grid gap-2 p-4">
							{[0, 1, 2, 3].map((i) => (
								<Skeleton key={i} className="h-12 w-full" />
							))}
						</div>
					) : query.isError ? (
						<p className="text-destructive px-4 py-12 text-center text-sm">{page("loadError")}</p>
					) : items.length === 0 ? (
						<div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
							<CabinovaMascot size={72} />
							<p className="font-medium">{unreadOnly || kind !== "all" ? page("noMatch") : t("empty")}</p>
							<p className="text-muted-foreground text-sm">{page("emptyHint")}</p>
						</div>
					) : (
						groups.map((g) => (
							<div key={g.day}>
								<h2 className="bg-muted/50 text-muted-foreground border-b px-4 py-1.5 text-xs font-medium first-letter:uppercase">
									{g.day}
								</h2>
								<ul className="divide-y border-b last:border-b-0">
									{g.items.map((n) => {
										const Icon = NOTIFICATION_ICONS[n.kind];
										return (
											<li key={n.id}>
												<button
													type="button"
													onClick={() => open(n)}
													className={cn(
														"hover:bg-muted/60 flex w-full items-start gap-3 px-4 py-3 text-start",
														!n.readAt && "bg-primary/5",
													)}
												>
													<span className="bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-lg">
														<Icon className="size-4" />
													</span>
													<span className="grid min-w-0 flex-1 gap-0.5">
														<span className={cn("text-sm", !n.readAt && "font-medium")}>{titleOf(n)}</span>
														<span className="text-muted-foreground text-xs">
															{[detailOf(n), ago(n)].filter(Boolean).join(" · ")}
														</span>
													</span>
													{!n.readAt && (
														<span className="bg-primary mt-1.5 size-2 shrink-0 rounded-full" aria-label={t("unreadDot")} />
													)}
												</button>
											</li>
										);
									})}
								</ul>
							</div>
						))
					)}
					{query.hasNextPage && (
						<div className="border-t p-2">
							<Button
								variant="ghost"
								size="sm"
								className="w-full"
								disabled={query.isFetchingNextPage}
								onClick={() => void query.fetchNextPage()}
							>
								{query.isFetchingNextPage && <IconSpinner className="animate-spin" />} {page("more")}
							</Button>
						</div>
					)}
				</div>
			</section>
		</div>
	);
}
