"use client";

import { useTranslations } from "next-intl";
import { Kbd, useModifierLabel } from "@/components/keyboard-shortcuts";
import { IconHistory, IconKeyboard } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useFormat } from "@/lib/use-format";

/** "Renouveler l'ordonnance": the last ordonnance's lines into today's, then its tab. */
export function RenewButton({ date, onRenew }: { date: string; onRenew: () => void }) {
	const t = useTranslations("dossier.headerActions");
	const format = useFormat();
	return (
		<Button
			type="button"
			variant="outline"
			size="sm"
			onClick={onRenew}
			title={t("renewTitle", { date: format.date(date) })}
		>
			<IconHistory /> <span className="hidden 2xl:inline">{t("renew")}</span>
			<span className="2xl:hidden">{t("renewShort")}</span>
		</Button>
	);
}

/** "?": the dossier's keyboard shortcuts, so they get used. */
export function ShortcutsHelp({ tabs }: { tabs: string[] }) {
	const t = useTranslations("dossier.headerActions");
	const mod = useModifierLabel();
	const rows: { keys: string[]; label: string }[] = [
		{ keys: ["1", "…", String(Math.min(9, tabs.length))], label: t("keys.tabs") },
		{ keys: [mod, "S"], label: t("keys.save") },
		{ keys: [mod, "B"], label: t("keys.bold") },
		{ keys: [mod, "I"], label: t("keys.italic") },
		{ keys: [mod, "U"], label: t("keys.underline") },
		{ keys: [mod, "Z"], label: t("keys.undo") },
		{ keys: ["Échap"], label: t("keys.escape") },
	];
	return (
		<Popover>
			<PopoverTrigger asChild>
				<Button type="button" variant="outline" size="icon" className="size-[26px] rounded-md" aria-label={t("shortcuts")} title={t("shortcuts")}>
					<IconKeyboard />
				</Button>
			</PopoverTrigger>
			<PopoverContent align="end" className="grid w-80 gap-3 p-4 text-sm">
				<p className="font-semibold">{t("shortcuts")}</p>
				<ul className="grid gap-1.5">
					{rows.map((r) => (
						<li key={r.label} className="flex items-center justify-between gap-3">
							<span className="text-muted-foreground text-xs">{r.label}</span>
							<span className="flex shrink-0 gap-1">
								{r.keys.map((k, i) => (k === "…" ? <span key={i} className="text-muted-foreground text-xs">…</span> : <Kbd key={i}>{k}</Kbd>))}
							</span>
						</li>
					))}
				</ul>
				<div className="grid gap-1 border-t pt-2">
					<p className="text-muted-foreground text-xs">{t("tabsList")}</p>
					<ol className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
						{tabs.slice(0, 9).map((label, i) => (
							<li key={label} className="flex items-center gap-1.5">
								<Kbd>{i + 1}</Kbd>
								<span className="truncate">{label}</span>
							</li>
						))}
					</ol>
				</div>
			</PopoverContent>
		</Popover>
	);
}
