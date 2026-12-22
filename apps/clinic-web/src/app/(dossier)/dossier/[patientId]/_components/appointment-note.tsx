"use client";

import { moroccoDay } from "@cabinova/morocco-time";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { ActPicker } from "@/components/act-picker";
import { IconCheck, IconNote, IconPlus, IconSpinner, IconTrash } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";
import {
	type AppointmentNote,
	appointmentNotesKey,
	type NoteUnit,
	noonOf,
	noteTarget,
} from "@/lib/appointment-notes";
import type { Act } from "@/lib/payments";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";

/** One tap for the usual delays. */
const PRESETS: { amount: number; unit: NoteUnit }[] = [
	{ amount: 15, unit: "days" },
	{ amount: 1, unit: "months" },
	{ amount: 3, unit: "months" },
	{ amount: 6, unit: "months" },
];

/**
 * « Note RDV » in the dossier's header: the doctor asks the desk for the
 * next visit (an act, in N days or months, a word for the desk). The desk
 * sees it on the patient's file and books it. One at a time: while it
 * waits, this opens on it, to edit or withdraw.
 */
export function AppointmentNoteButton({
	patientId,
	visitId,
	defaultAct,
}: {
	patientId: string;
	visitId: string | null;
	/** The visit's act, offered first. */
	defaultAct?: string | null;
}) {
	const t = useTranslations("dossier.appointmentNote");
	const format = useFormat();
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [act, setAct] = useState<string>(defaultAct ?? "");
	const [amount, setAmount] = useState("");
	const [unit, setUnit] = useState<NoteUnit>("months");
	const [note, setNote] = useState("");
	const [saving, setSaving] = useState(false);
	const [tried, setTried] = useState(false);

	const notes = useQuery({
		queryKey: appointmentNotesKey(patientId),
		queryFn: () => api<AppointmentNote[]>(`/patients/${patientId}/appointment-notes`),
	});
	const acts = useQuery({ queryKey: ["acts"], queryFn: () => api<Act[]>("/acts"), enabled: open });
	const current = notes.data?.[0] ?? null;
	const n = Number(amount);
	const valid = Number.isInteger(n) && n >= 1 && n <= 365;
	const target = valid ? noteTarget(moroccoDay(), n, unit) : null;
	const when = (a: number, u: NoteUnit) => t(u === "days" ? "inDays" : "inMonths", { count: a });

	/** Blank, or the waiting note's values. */
	const reset = (from: AppointmentNote | null = current) => {
		setAct(from?.act ?? defaultAct ?? "");
		setAmount(from ? String(from.amount) : "");
		setUnit(from?.unit ?? "months");
		setNote(from?.note ?? "");
		setTried(false);
	};
	const save = async () => {
		setTried(true);
		if (!act || !valid) return;
		setSaving(true);
		try {
			await api(current ? `/patients/${patientId}/appointment-note` : `/patients/${patientId}/appointment-notes`, {
				method: current ? "PATCH" : "POST",
				body: JSON.stringify({ act, amount: n, unit, note: note.trim() || null, appointmentId: visitId ?? undefined }),
			});
			await queryClient.invalidateQueries({ queryKey: appointmentNotesKey(patientId) });
			toast.success(t(current ? "updated" : "saved"));
			setOpen(false);
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("error"));
		} finally {
			setSaving(false);
		}
	};
	const withdraw = async (id: string) => {
		try {
			await api(`/appointment-notes/${id}`, { method: "DELETE" });
			await queryClient.invalidateQueries({ queryKey: appointmentNotesKey(patientId) });
			toast.success(t("withdrawn"));
			setOpen(false);
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("error"));
		}
	};

	return (
		<Popover
			open={open}
			onOpenChange={(next) => {
				setOpen(next);
				if (next) reset();
			}}
		>
			<PopoverTrigger asChild>
				<Button type="button" variant="white" size="sm">
					<IconNote /> {t("button")}
					{current && <span className="bg-warning size-2 rounded-full" aria-hidden />}
				</Button>
			</PopoverTrigger>
			<PopoverContent align="end" className="w-[30rem] p-0">
				<div className="border-b p-3">
					<p className="text-sm font-medium">{t("title")}</p>
					<p className="text-muted-foreground text-xs">
						{current
							? t("editing", {
									date: format.date(current.createdAt, { day: "numeric", month: "long" }),
									name: current.practitioner?.name ?? "—",
								})
							: t("hint")}
					</p>
				</div>

				<form
					className="grid gap-3 p-3"
					onSubmit={(e) => {
						e.preventDefault();
						void save();
					}}
				>
					<div className="grid gap-1.5">
						<Label htmlFor="note-act">{t("act")}</Label>
						<ActPicker
							id="note-act"
							acts={acts.data ?? []}
							value={act}
							onChange={(a) => setAct(a?.name ?? "")}
							placeholder={t("actPlaceholder")}
							invalid={tried && !act}
						/>
					</div>
					<div className="grid gap-1.5">
						<Label htmlFor="note-amount">{t("in")}</Label>
						<div className="flex gap-2">
							<Input
								id="note-amount"
								type="number"
								inputMode="numeric"
								min={1}
								max={365}
								value={amount}
								onChange={(e) => setAmount(e.target.value)}
								aria-invalid={tried && !valid}
								className="w-20 tabular-nums"
							/>
							<div className="bg-muted inline-flex flex-1 rounded-lg p-0.5" role="radiogroup" aria-label={t("in")}>
								{(["days", "months"] as const).map((u) => (
									<button
										key={u}
										type="button"
										role="radio"
										aria-checked={unit === u}
										onClick={() => setUnit(u)}
										className={cn(
											"flex-1 rounded-md text-sm transition-colors",
											unit === u ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground",
										)}
									>
										{t(u)}
									</button>
								))}
							</div>
						</div>
						<div className="flex flex-wrap gap-1.5">
							{PRESETS.map((p) => (
								<button
									key={`${p.amount}${p.unit}`}
									type="button"
									onClick={() => {
										setAmount(String(p.amount));
										setUnit(p.unit);
									}}
									className={cn(
										"rounded-full border px-2.5 py-0.5 text-xs transition-colors",
										n === p.amount && unit === p.unit
											? "border-primary bg-primary/10 text-primary"
											: "hover:bg-muted text-muted-foreground",
									)}
								>
									{when(p.amount, p.unit)}
								</button>
							))}
						</div>
						<p className={cn("text-xs", tried && !valid ? "text-destructive" : "text-muted-foreground")}>
							{target
								? t("around", { date: format.date(noonOf(target), { weekday: "long", day: "numeric", month: "long", year: "numeric" }) })
								: t("amountHint")}
						</p>
					</div>
					<div className="grid gap-1.5">
						<Label htmlFor="note-text">{t("note")}</Label>
						<Textarea
							id="note-text"
							rows={2}
							maxLength={500}
							value={note}
							onChange={(e) => setNote(e.target.value)}
							placeholder={t("notePlaceholder")}
						/>
					</div>
					<div className="flex items-center justify-end gap-2">
						{current && (
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="text-muted-foreground hover:text-destructive me-auto"
								onClick={() => void withdraw(current.id)}
							>
								<IconTrash /> {t("withdraw")}
							</Button>
						)}
						<Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
							{t("cancel")}
						</Button>
						<Button type="submit" size="sm" disabled={saving}>
							{saving ? <IconSpinner className="animate-spin" /> : current ? <IconCheck /> : <IconPlus />}{" "}
							{t(current ? "update" : "save")}
						</Button>
					</div>
				</form>
			</PopoverContent>
		</Popover>
	);
}
