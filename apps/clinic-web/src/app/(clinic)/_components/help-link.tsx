import { useTranslations } from "next-intl";
import { IconSupport } from "@/components/icons";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";

/** "Contacter le support" at the bottom of the sidebar, like the menu entries (icon only when collapsed). */
export function HelpLink() {
	const t = useTranslations("common.help");
	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<SidebarMenuButton asChild tooltip={t("action")} className="text-sidebar-foreground/70">
					<a href="mailto:support@cabinova.ma">
						<IconSupport />
						<span>{t("action")}</span>
					</a>
				</SidebarMenuButton>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
