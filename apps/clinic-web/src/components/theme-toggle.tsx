"use client";

import { HEADER_CONTROL } from "@/app/(clinic)/_components/header-style";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useState } from "react";
import { IconMonitor, IconMoon, IconSun } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { applyPalette, DEFAULT_PALETTE, isPalette, PALETTES } from "@/lib/palettes";

const THEMES = [
	{ value: "light", icon: IconSun },
	{ value: "dark", icon: IconMoon },
	{ value: "system", icon: IconMonitor },
] as const;

/** Header button: light, dark or follow the system, then the colour theme. */
export function ThemeToggle() {
	const { theme, setTheme } = useTheme();
	const t = useTranslations("common.theme");

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="outline" size="icon" className={`size-9 ${HEADER_CONTROL}`} aria-label={t("label")}>
					{/* Both icons rendered, CSS picks one: no flash before the theme is known. */}
					<IconSun className="dark:hidden" />
					<IconMoon className="hidden dark:block" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-52">
				<DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{t("title")}</DropdownMenuLabel>
				<DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
					{THEMES.map(({ value, icon: Icon }) => (
						<DropdownMenuRadioItem key={value} value={value}>
							<Icon />
							{t(value)}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
				<DropdownMenuSeparator />
				<PaletteChoice />
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/** Thème 1, Thème 2…: mounted when the menu opens, so it reads the page's current one. */
function PaletteChoice() {
	const t = useTranslations("common.theme");
	const [palette, setPalette] = useState(() => {
		const current = document.documentElement.dataset.palette;
		return isPalette(current) ? current : DEFAULT_PALETTE;
	});
	return (
		<>
			<DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{t("palette")}</DropdownMenuLabel>
			<DropdownMenuRadioGroup
				value={palette}
				onValueChange={(v) => {
					if (!isPalette(v)) return;
					applyPalette(v);
					setPalette(v);
				}}
			>
				{PALETTES.map(({ id, swatch }) => (
					<DropdownMenuRadioItem key={id} value={id}>
						<span
							aria-hidden
							className="size-4 shrink-0 rounded-full ring-1 ring-black/10"
							style={{ background: `linear-gradient(135deg, ${swatch[0]} 50%, ${swatch[1]} 50%)` }}
						/>
						{t(`palettes.${id}`)}
					</DropdownMenuRadioItem>
				))}
			</DropdownMenuRadioGroup>
		</>
	);
}
