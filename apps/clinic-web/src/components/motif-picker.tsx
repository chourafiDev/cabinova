"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconCheck, IconChevronsUpDown, IconPlus, IconSpinner } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { api } from "@/lib/api-client";
import { APPOINTMENT_MOTIFS_KEY, type AppointmentMotif, MOTIF_NAME_MAX, MOTIFS_MAX } from "@/lib/appointments";
import { cn } from "@/lib/utils";

/**
 * The appointment's motifs, several from the cabinet's list (Paramètres ›
 * Motifs), searchable. A motif missing from the list is added on the fly
 * (« Ajouter « … » »). The value is the motifs' names, as appointments keep them.
 */
export function MotifPicker({
	value,
	onChange,
	id,
	disabled,
}: {
	value: string[];
	onChange: (motifs: string[]) => void;
	id?: string;
	disabled?: boolean;
}) {
	const t = useTranslations("common.motifPicker");
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [search, setSearch] = useState("");
	const [adding, setAdding] = useState(false);
	const list = useQuery({
		queryKey: APPOINTMENT_MOTIFS_KEY,
		queryFn: () => api<AppointmentMotif[]>("/appointment-motifs"),
		staleTime: 60_000,
	});
	const motifs = list.data ?? [];
	const chosen = new Set(value.map((v) => v.toLowerCase()));
	const typed = search.trim().replace(/\s+/g, " ");
	const exists = motifs.some((m) => m.name.toLowerCase() === typed.toLowerCase());
	const full = value.length >= MOTIFS_MAX;

	const toggle = (name: string) => {
		if (chosen.has(name.toLowerCase())) onChange(value.filter((v) => v.toLowerCase() !== name.toLowerCase()));
		else if (!full) onChange([...value, name]);
	};

	async function add() {
		if (typed.length < 2 || full) return;
		setAdding(true);
		try {
			const motif = await api<AppointmentMotif>("/appointment-motifs", {
				method: "POST",
				body: JSON.stringify({ name: typed }),
			});
			queryClient.setQueryData<AppointmentMotif[]>(APPOINTMENT_MOTIFS_KEY, (old) =>
				old?.some((m) => m.id === motif.id)
					? old
					: [...(old ?? []), motif].sort((a, b) => a.name.localeCompare(b.name, "fr")),
			);
			if (!chosen.has(motif.name.toLowerCase())) onChange([...value, motif.name]);
			setSearch("");
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("addError"));
		} finally {
			setAdding(false);
		}
	}

	return (
		<div>
			<Popover open={open} onOpenChange={setOpen}>
				<PopoverTrigger asChild>
					<Button
						id={id}
						type="button"
						variant="outline"
						role="combobox"
						aria-expanded={open}
						disabled={disabled}
						className="h-auto min-h-10 w-full justify-between py-1.5 font-normal"
					>
						{value.length === 0 ? (
							<span className="text-muted-foreground truncate">{t("placeholder")}</span>
						) : (
							<span className="flex min-w-0 flex-wrap gap-1">
								{value.map((name) => (
									<span key={name} className="bg-brand/10 text-brand rounded-md px-1.5 py-0.5 text-xs font-medium">
										{name}
									</span>
								))}
							</span>
						)}
						<IconChevronsUpDown className="size-4 shrink-0 opacity-50" />
					</Button>
				</PopoverTrigger>
				<PopoverContent className="w-(--radix-popover-trigger-width) min-w-72 p-0" align="start">
					<Command>
						<CommandInput
							placeholder={t("search")}
							value={search}
							onValueChange={setSearch}
							maxLength={MOTIF_NAME_MAX}
						/>
						<CommandList>
							<CommandEmpty>{list.isPending ? <IconSpinner className="mx-auto size-4 animate-spin" /> : t("empty")}</CommandEmpty>
							<CommandGroup>
								{motifs.map((m) => {
									const on = chosen.has(m.name.toLowerCase());
									return (
										<CommandItem
											key={m.id}
											value={m.id}
											keywords={[m.name]}
											disabled={!on && full}
											onSelect={() => toggle(m.name)}
										>
											<span className="min-w-0 flex-1 truncate">{m.name}</span>
											<IconCheck className={cn("size-4", on ? "opacity-100" : "opacity-0")} />
										</CommandItem>
									);
								})}
							</CommandGroup>
							{typed.length >= 2 && !exists && (
								<CommandGroup>
									<CommandItem value={`__add__${typed}`} keywords={[typed]} disabled={adding || full} onSelect={add}>
										{adding ? <IconSpinner className="animate-spin" /> : <IconPlus />}
										<span className="truncate">{t("add", { name: typed })}</span>
									</CommandItem>
								</CommandGroup>
							)}
						</CommandList>
					</Command>
				</PopoverContent>
			</Popover>
		</div>
	);
}

/** The motifs as small tags, then the précision (the waiting room, the dossier). */
export function MotifTags({ motifs, precision, className }: { motifs?: string[]; precision?: string | null; className?: string }) {
	const list = motifs ?? [];
	const text = precision?.trim();
	if (list.length === 0 && !text) return null;
	return (
		<span className={cn("grid gap-1", className)}>
			{list.length > 0 && (
				<span className="flex flex-wrap gap-1">
					{list.map((name) => (
						<span key={name} className="bg-brand/10 text-brand rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap">
							{name}
						</span>
					))}
				</span>
			)}
			{text && <span className="line-clamp-2 text-sm break-words" title={text}>{text}</span>}
		</span>
	);
}
