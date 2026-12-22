"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { IconChat, IconClose, IconFlash } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { api } from "@/lib/api-client";
import { BADGE_POLL_MS, UNREAD_KEY } from "@/lib/chat";
import type { ClinicSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { QuickMessages } from "../messages/_components/quick-messages";
import { AssistantDockButton, AssistantSheet } from "./assistant-panel";
import { ChatLauncher } from "./chat-launcher";
import { CommandPalette } from "./command-palette";
import { DOCK_SOLID } from "./dock-style";
import { useCurrentUser } from "@/components/current-user";
import { can } from "@/lib/permissions";

/**
 * One round button in the bottom-right corner, on every page: a click
 * unfolds the chat and, for doctors, the quick messages to the front desk
 * (and the search on pages without the app header). It carries the chat's
 * unread count while folded.
 */
export function Dock({
	spaces,
	withSearch = false,
	assistant = false,
}: {
	spaces: ClinicSession["spaces"];
	/** The search as a round button too (pages without the app header). */
	withSearch?: boolean;
	/** The cabinet's offer includes the assistant (and Cabinova's key is set). */
	assistant?: boolean;
}) {
	const t = useTranslations("chat.dock");
	const [open, setOpen] = useState(false);
	const [assistantOpen, setAssistantOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const unread = useQuery({
		queryKey: UNREAD_KEY,
		queryFn: () => api<{ count: number }>("/chat/unread"),
		refetchInterval: BADGE_POLL_MS,
	});
	const count = unread.data?.count ?? 0;
	const medical = can(useCurrentUser(), "medical");
	// On the Messages page the chat button steps aside: nothing left for a secretary.
	const empty = usePathname().startsWith("/messages") && !medical && !withSearch && !assistant;

	// Folds on Escape or a click elsewhere; not from inside the chat or
	// Accueil panels (portalled, outside this element).
	useEffect(() => {
		if (!open) return;
		const onPointer = (e: PointerEvent) => {
			const target = e.target as Element | null;
			if (root.current?.contains(target) || target?.closest("[data-radix-popper-content-wrapper]")) return;
			setOpen(false);
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape" && !document.querySelector("[data-radix-popper-content-wrapper]")) setOpen(false);
		};
		document.addEventListener("pointerdown", onPointer);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("pointerdown", onPointer);
			document.removeEventListener("keydown", onKey);
		};
	}, [open]);

	if (empty) return null;
	return (
		<div
			ref={root}
			role="toolbar"
			aria-label={t("label")}
			className="fixed end-4 bottom-4 z-50 flex flex-col items-end gap-2 print:hidden"
		>
			{open && (
				<div className="animate-in fade-in slide-in-from-bottom-2 flex flex-col items-end gap-2 duration-200">
					{withSearch && <CommandPalette spaces={spaces} variant="icon" />}
					{assistant && (
						<AssistantDockButton
							onOpen={() => {
								setOpen(false);
								setAssistantOpen(true);
							}}
						/>
					)}
					{medical && <QuickActions />}
					<ChatLauncher />
				</div>
			)}
			<Button
				size="icon"
				aria-expanded={open}
				aria-label={open ? t("close") : count ? `${t("open")} · ${t("unread", { count })}` : t("open")}
				title={open ? t("close") : t("open")}
				onClick={() => setOpen((o) => !o)}
				className={cn(DOCK_SOLID, "relative size-12 [&_svg:not([class*='size-'])]:size-5", open && "bg-foreground hover:bg-foreground/90")}
			>
				{open ? <IconClose className="animate-in spin-in-90 duration-200" /> : <IconChat />}
				{!open && count > 0 && (
					<span
						aria-hidden
						className="bg-destructive ring-background absolute -end-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold text-white tabular-nums shadow-sm ring-2"
					>
						{count > 99 ? "99+" : count}
					</span>
				)}
			</Button>
			{assistant && <AssistantSheet open={assistantOpen} onOpenChange={setAssistantOpen} />}
		</div>
	);
}

function QuickActions() {
	const t = useTranslations("chat.dock");
	const [open, setOpen] = useState(false);
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button
					className={cn(DOCK_SOLID, "bg-highlight px-3")}
					title={t("quickHint")}
				>
					<IconFlash />
					<span className="hidden sm:inline">{t("quick")}</span>
				</Button>
			</PopoverTrigger>
			<PopoverContent
				side="left"
				align="end"
				sideOffset={12}
				className="w-[min(380px,calc(100vw-2rem))] rounded-2xl p-3 shadow-xl"
			>
				<QuickMessages onSent={() => setTimeout(() => setOpen(false), 600)} />
			</PopoverContent>
		</Popover>
	);
}
