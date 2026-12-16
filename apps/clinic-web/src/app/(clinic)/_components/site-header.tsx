"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ThemeToggle } from "@/components/theme-toggle";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbList,
	BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import type { ClinicSession } from "@/lib/session";
import { CommandPalette } from "./command-palette";
import { findNavItem } from "./nav";
import { NotificationBell } from "./notification-bell";
import { UserMenu } from "./user-menu";
import { VisitChips } from "./visit-chips";

export function SiteHeader({ user, spaces }: { user: ClinicSession["user"]; spaces: ClinicSession["spaces"] }) {
	const pathname = usePathname();
	const t = useTranslations("nav.items");
	const common = useTranslations("common");
	const title = t(findNavItem(pathname, useSearchParams())?.key ?? "dashboard");

	return (
		// On the sidebar's plum: the title, the chips and the account in the dark palette;
		// the search, the bell and the theme switch stay white.
		<header className="sticky top-0 z-50 flex h-13 shrink-0 items-center gap-2 px-4">
			<div className="dark text-foreground contents">
				<SidebarTrigger className="-ms-1" />
				<Separator
					orientation="vertical"
					className="me-1 my-auto data-[orientation=vertical]:h-6"
				/>
				<Breadcrumb aria-label={common("breadcrumb")}>
					<BreadcrumbList>
						<BreadcrumbItem>
							<BreadcrumbPage className="font-semibold">{title}</BreadcrumbPage>
						</BreadcrumbItem>
					</BreadcrumbList>
				</Breadcrumb>
			</div>
			<div className="ms-auto flex flex-1 items-center justify-end gap-2">
				<VisitChips />
				{/* The search (⌘K), beside the notifications. */}
				<CommandPalette spaces={spaces} />
				<NotificationBell />
				<span data-tour="account" className="flex items-center gap-2">
					<ThemeToggle />
					<span className="dark text-foreground contents">
						<UserMenu user={user} />
					</span>
				</span>
			</div>
		</header>
	);
}
