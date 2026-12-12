"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { LinkPending } from "@/components/link-pending";
import { usePathname, useSearchParams } from "next/navigation";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
} from "@/components/ui/sidebar";
import { directionOf } from "@/i18n/config";
import type { ClinicSession } from "@/lib/session";
import { ChatBadge } from "./chat-badge";
import { HelpLink } from "./help-link";
import { SpaceSwitcher } from "./space-switcher";
import { findNavItem, navGroups, visibleNavItems } from "./nav";
import { useCurrentUser } from "@/components/current-user";

export function AppSidebar({
	cabinet,
	spaces,
	subscription,
}: {
	cabinet: ClinicSession["cabinet"];
	spaces: ClinicSession["spaces"];
	subscription: ClinicSession["subscription"];
}) {
	const user = useCurrentUser();
	const pathname = usePathname();
	const active = findNavItem(pathname, useSearchParams());
	const t = useTranslations("nav");

	return (
		<Sidebar collapsible="icon" variant="inset" side={directionOf(useLocale()) === "rtl" ? "right" : "left"}>
			<SidebarHeader>
				{spaces ? (
					<SpaceSwitcher cabinet={cabinet} spaces={spaces} subscription={subscription} />
				) : (
					<SidebarMenu>
						<SidebarMenuItem>
							<SidebarMenuButton size="lg" asChild>
								<Link href="/" aria-label={t("home", { cabinet: cabinet.name })}>
									<span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">
										{cabinet.name.replace(/^cabinet\s+/i, "").charAt(0).toUpperCase()}
									</span>
									<span className="grid min-w-0 leading-tight">
										<span className="truncate font-semibold">{cabinet.name}</span>
										<span className="truncate text-xs text-muted-foreground">
											{cabinet.specialty ?? cabinet.city ?? `${cabinet.subdomain}.cabinova.ma`}
										</span>
									</span>
								</Link>
							</SidebarMenuButton>
						</SidebarMenuItem>
					</SidebarMenu>
				)}
			</SidebarHeader>

			<SidebarContent data-tour="nav">
				{navGroups.map((group) => ({ ...group, items: visibleNavItems(group.items, user) }))
					// A group whose items this person can't see isn't shown at all.
					.filter((group) => group.items.length > 0)
					.map((group) => (
					<SidebarGroup key={group.key}>
						<SidebarGroupLabel>{t(`groups.${group.key}`)}</SidebarGroupLabel>
						<SidebarMenu>
							{group.items.map((item) => (
								<SidebarMenuItem key={item.href}>
									<SidebarMenuButton asChild isActive={active?.href === item.href} tooltip={t(`items.${item.key}`)}>
										<Link href={item.href}>
											<item.icon />
											<span>{t(`items.${item.key}`)}</span>
											<LinkPending />
										</Link>
									</SidebarMenuButton>
									{active?.href === item.href && (
										// Over the active item's background, at its start edge.
										<span
											aria-hidden
											className="bg-primary pointer-events-none absolute start-0 top-1/2 h-4 w-1 -translate-y-1/2 rounded-full"
										/>
									)}
									{item.key === "messages" && <ChatBadge />}
								</SidebarMenuItem>
							))}
						</SidebarMenu>
					</SidebarGroup>
				))}
			</SidebarContent>

			<SidebarFooter>
				<HelpLink />
			</SidebarFooter>
		</Sidebar>
	);
}
