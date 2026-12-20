"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { type AppIcon, IconBuilding, IconCalendar, IconDocument, IconPrinter, IconShieldCheck, IconUser } from "@/components/icons";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SETTINGS_GROUPS, type SettingsGroup, type SettingsSection } from "@/lib/settings";
import { cn } from "@/lib/utils";

const GROUP_ICON: Record<SettingsGroup, AppIcon> = {
	account: IconUser,
	cabinet: IconBuilding,
	agenda: IconCalendar,
	security: IconShieldCheck,
	models: IconDocument,
	letterhead: IconPrinter,
};

/** No focus ring on these tabs (the current one is already marked). */
const NO_RING = "focus-visible:ring-0 focus-visible:ring-offset-0";

/**
 * Paramètres on two levels, so the list can grow: a tab per group
 * (Mon compte, Cabinet, Agenda & tarifs, Sécurité, Mes modèles), then the group's
 * sections as a row below (when it has more than one). A group opens on its
 * first section. Each section is a link to its page; its hint is the tooltip.
 */
export function SettingsNav({ sections }: { sections: SettingsSection[] }) {
	const pathname = usePathname();
	const router = useRouter();
	const t = useTranslations("settings");
	const current = sections.find((s) => pathname === s.href) ?? sections[0];
	if (!current) return null;
	const groups = SETTINGS_GROUPS.filter((g) => sections.some((s) => s.group === g));
	const firstOf = (g: SettingsGroup) => sections.find((s) => s.group === g)!.href;
	const inGroup = sections.filter((s) => s.group === current.group);

	return (
		<nav aria-label={t("sectionsLabel")} className="grid min-w-0 gap-2">
			{groups.length > 1 && (
				<Tabs value={current.group} onValueChange={(g) => router.push(firstOf(g as SettingsGroup))} className="min-w-0">
					<ScrollRow>
						{groups.map((g) => {
							const Icon = GROUP_ICON[g];
							return (
								<TabsTrigger key={g} value={g} asChild className={cn("flex-none px-3", NO_RING)}>
									<Link href={firstOf(g)}>
										<Icon /> {t(`groups.${g}`)}
									</Link>
								</TabsTrigger>
							);
						})}
					</ScrollRow>
				</Tabs>
			)}
			{inGroup.length > 1 && (
				<Tabs value={current.href} onValueChange={(href) => router.push(href)} className="min-w-0">
					<ScrollRow line>
						{inGroup.map((s) => (
							<TabsTrigger key={s.href} value={s.href} asChild className={cn("flex-none px-2.5", NO_RING)} title={t(`sections.${s.key}.hint`)}>
								<Link href={s.href}>{t(`sections.${s.key}.label`)}</Link>
							</TabsTrigger>
						))}
					</ScrollRow>
				</Tabs>
			)}
		</nav>
	);
}

/** A tab row that scrolls sideways with no scrollbar: the current tab kept in view, a mouse wheel moves it. */
function ScrollRow({ line, children }: { line?: boolean; children: React.ReactNode }) {
	const list = useRef<HTMLDivElement>(null);
	const pathname = usePathname();

	useEffect(() => {
		list.current?.querySelector<HTMLElement>("[data-state=active]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
	}, [pathname]);

	useEffect(() => {
		const el = list.current;
		if (!el) return;
		const onWheel = (e: WheelEvent) => {
			if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return;
			e.preventDefault();
			el.scrollLeft += document.dir === "rtl" ? -e.deltaY : e.deltaY;
		};
		el.addEventListener("wheel", onWheel, { passive: false });
		return () => el.removeEventListener("wheel", onWheel);
	}, []);

	return (
		<TabsList
			ref={list}
			variant={line ? "line" : "default"}
			className={cn(
				"max-w-full justify-start overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
				line && "w-full border-b",
			)}
		>
			{children}
		</TabsList>
	);
}
