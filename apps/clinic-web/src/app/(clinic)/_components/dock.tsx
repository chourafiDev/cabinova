"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { IconFlash } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { isMedicalRole } from "@/lib/patients";
import type { ClinicSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { QuickMessages } from "../messages/_components/quick-messages";
import { ChatLauncher } from "./chat-launcher";
import { CommandPalette } from "./command-palette";
import { DOCK_SOLID } from "./dock-style";

/**
 * The floating bar, bottom centre, on every page: the search (⌘K), the
 * chat, and for doctors the quick messages to the front desk.
 */
export function Dock({
	spaces,
	role,
	sticky = false,
}: {
	spaces: ClinicSession["spaces"];
	role: string;
	/**
	 * At the end of a scrolling panel (the clinic pages, beside the sidebar):
	 * centred on the page, not the window, and it makes its own room.
	 */
	sticky?: boolean;
}) {
	const t = useTranslations("chat.dock");
	return (
		<div
			className={cn(
				"pointer-events-none bottom-4 z-50 flex justify-center px-4",
				sticky ? "sticky mt-2 mb-4" : "fixed inset-x-0",
			)}
		>
			<div
				role="toolbar"
				aria-label={t("label")}
				className={cn(
					"bg-background/75 pointer-events-auto relative flex max-w-full items-center gap-1 rounded-[20px] p-1.5 backdrop-blur-xl backdrop-saturate-150",
					// Hairline ring and a soft, layered shadow: lifted, not boxed.
					"ring-1 ring-black/[0.07] dark:ring-white/10",
					"shadow-[0_1px_2px_rgb(0_0_0/0.05),0_10px_28px_-8px_rgb(0_0_0/0.18),0_28px_56px_-16px_rgb(0_0_0/0.22)]",
					// A light catching the top edge.
					"before:pointer-events-none before:absolute before:inset-0 before:rounded-[inherit] before:shadow-[inset_0_1px_0_rgb(255_255_255/0.7)] dark:before:shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]",
					"animate-in fade-in slide-in-from-bottom-3 duration-500",
				)}
			>
				<CommandPalette spaces={spaces} role={role} />
				<Divider />
				<ChatLauncher />
				{isMedicalRole(role) && (
					<>
						<Divider />
						<QuickActions />
					</>
				)}
			</div>
		</div>
	);
}

function Divider() {
	return <span aria-hidden className="bg-border/80 mx-0.5 h-6 w-px shrink-0" />;
}

function QuickActions() {
	const t = useTranslations("chat.dock");
	const [open, setOpen] = useState(false);
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button
					className={cn(
						DOCK_SOLID,
						"bg-highlight px-3.5",
					)}
					title={t("quickHint")}
				>
					<IconFlash />
					<span className="hidden sm:inline">{t("quick")}</span>
				</Button>
			</PopoverTrigger>
			<PopoverContent
				side="top"
				align="center"
				sideOffset={14}
				className="w-[min(380px,calc(100vw-2rem))] rounded-2xl p-3 shadow-xl"
			>
				<QuickMessages onSent={() => setTimeout(() => setOpen(false), 600)} />
			</PopoverContent>
		</Popover>
	);
}
