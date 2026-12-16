"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCurrentUser } from "@/components/current-user";
import { IconCalendarAdd } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { openQuickBooking } from "@/components/quick-booking";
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
import { can } from "@/lib/permissions";
import type { ClinicSession } from "@/lib/session";
import { AgendaBadge, hasAgendaBadge } from "./agenda-badge";
import { ChatBadge } from "./chat-badge";
import { findNavItem, navGroups, visibleNavItems } from "./nav";
import { SpaceSwitcher } from "./space-switcher";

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
	const tc = useTranslations("common");

	return (
		<Sidebar
			collapsible="icon"
			variant="inset"
			side={directionOf(useLocale()) === "rtl" ? "right" : "left"}
		>
			<SidebarHeader>
				{spaces ? (
					<SpaceSwitcher
						cabinet={cabinet}
						spaces={spaces}
						subscription={subscription}
					/>
				) : (
					<SidebarMenu>
						<SidebarMenuItem>
							<SidebarMenuButton size="lg" asChild>
								<Link
									href="/"
									aria-label={t("home", { cabinet: cabinet.name })}
								>
									<span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sm font-semibold text-sidebar-primary-foreground">
										{cabinet.name
											.replace(/^cabinet\s+/i, "")
											.charAt(0)
											.toUpperCase()}
									</span>
									<span className="grid min-w-0 leading-tight">
										<span className="truncate font-semibold">
											{cabinet.name}
										</span>
										<span className="truncate text-xs text-sidebar-foreground/60">
											{cabinet.specialty ??
												cabinet.city ??
												`${cabinet.subdomain}.cabinova.ma`}
										</span>
									</span>
								</Link>
							</SidebarMenuButton>
						</SidebarMenuItem>
					</SidebarMenu>
				)}
			</SidebarHeader>

			<SidebarContent data-tour="nav">
				{navGroups
					.map((group) => ({
						...group,
						items: visibleNavItems(group.items, user),
					}))
					// A group whose items this person can't see isn't shown at all.
					.filter((group) => group.items.length > 0)
					.map((group) => (
						<SidebarGroup key={group.key}>
							<SidebarGroupLabel>{t(`groups.${group.key}`)}</SidebarGroupLabel>
							<SidebarMenu>
								{group.items.map((item) => (
									<SidebarMenuItem key={item.href}>
										<SidebarMenuButton
											asChild
											isActive={active?.href === item.href}
											tooltip={t(`items.${item.key}`)}
										>
											<Link href={item.href}>
												<item.icon />
												<span>{t(`items.${item.key}`)}</span>
												<LinkPending />
											</Link>
										</SidebarMenuButton>
										{item.key === "messages" && <ChatBadge />}
										{group.key === "agenda" && hasAgendaBadge(item.key) && <AgendaBadge item={item.key} />}
									</SidebarMenuItem>
								))}
							</SidebarMenu>
						</SidebarGroup>
					))}
			</SidebarContent>

			<SidebarFooter>
				{/* New appointment, from any page: always at the bottom, in view. */}
				{can(user, "agenda") && (
					<SidebarMenu>
						<SidebarMenuItem>
							<SidebarMenuButton
								tooltip={tc("quickBooking.button")}
								onClick={() => openQuickBooking()}
								className="bg-warning hover:bg-warning/90 active:bg-warning/90 justify-center font-medium text-sidebar hover:text-sidebar active:text-sidebar"
							>
								<IconCalendarAdd />
								{/* Folded: the icon alone, centered. */}
								<span className="group-data-[collapsible=icon]:hidden">{tc("quickBooking.button")}</span>
							</SidebarMenuButton>
						</SidebarMenuItem>
					</SidebarMenu>
				)}
			</SidebarFooter>
		</Sidebar>
	);
}
