"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { IconChevronDown, IconColumns } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/** A column the person can hide: the `data-col` its header and cells carry, and its header's text. */
export type ToggleColumn = { id: string; label: string };

const EVENT = "cabinova:table-columns";
const keyOf = (table: string) => `cabinova.columns.${table}`;

/** The hidden columns of a table, as this browser remembers them ("[]" when none or unreadable). */
function read(table: string) {
	try {
		return localStorage.getItem(keyOf(table)) ?? "[]";
	} catch {
		return "[]";
	}
}

function subscribe(onChange: () => void) {
	window.addEventListener(EVENT, onChange);
	// Another tab changed it.
	window.addEventListener("storage", onChange);
	return () => {
		window.removeEventListener(EVENT, onChange);
		window.removeEventListener("storage", onChange);
	};
}

function parse(json: string): string[] {
	try {
		const value: unknown = JSON.parse(json);
		return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
	} catch {
		return [];
	}
}

/**
 * "Colonnes ▾": shows or hides a table's columns, remembered per table in
 * this browser (a convenience: everything shows when it can't be read).
 * The table carries `data-table={table}` and each hideable header and cell
 * `data-col={id}`; a style rule hides the unticked ones, so it works the
 * same for tables rendered on the server. A column already hidden on small
 * screens stays hidden there.
 */
export function TableColumns({
	table,
	columns,
	compact = false,
	className,
}: {
	table: string;
	columns: ToggleColumn[];
	/** In a header cell: the icon only. */
	compact?: boolean;
	className?: string;
}) {
	const t = useTranslations("common.columns");
	// Everything shows on the server and until this browser's choice is read.
	const [hidden, setHidden] = useState<string[]>([]);
	useEffect(() => {
		const load = () => setHidden(parse(read(table)));
		load();
		return subscribe(load);
	}, [table]);

	const toggle = (id: string, show: boolean) => {
		const next = show ? hidden.filter((h) => h !== id) : [...new Set([...hidden, id])];
		try {
			localStorage.setItem(keyOf(table), JSON.stringify(next));
		} catch {
			// Not remembered (private window, storage blocked): nothing else to do.
		}
		window.dispatchEvent(new Event(EVENT));
	};

	const css = hidden
		.filter((id) => /^[a-z][a-zA-Z0-9-]*$/.test(id))
		.map((id) => `[data-table="${table}"] [data-col="${id}"]{display:none!important}`)
		.join("");
	const count = columns.filter((c) => hidden.includes(c.id)).length;

	return (
		<>
			{css && <style>{css}</style>}
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button
						type="button"
						variant={compact ? "ghost" : "outline"}
						size={compact ? "icon-sm" : "sm"}
						aria-label={t("label")}
						title={t("label")}
						className={cn(compact ? "text-muted-foreground" : "font-normal", className)}
					>
						<IconColumns />
						{!compact && (
							<>
								{t("label")}
								{count > 0 && <span className="text-muted-foreground tabular-nums">{t("hidden", { count })}</span>}
								<IconChevronDown className="opacity-60" />
							</>
						)} 
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="min-w-48">
					<DropdownMenuLabel className="text-muted-foreground text-xs font-normal">{t("title")}</DropdownMenuLabel>
					<DropdownMenuSeparator />
					{columns.map((c) => (
						<DropdownMenuCheckboxItem
							key={c.id}
							checked={!hidden.includes(c.id)}
							// Stays open: several columns in a row.
							onSelect={(e) => e.preventDefault()}
							onCheckedChange={(show) => toggle(c.id, show === true)}
						>
							{c.label}
						</DropdownMenuCheckboxItem>
					))}
				</DropdownMenuContent>
			</DropdownMenu>
		</>
	);
}
