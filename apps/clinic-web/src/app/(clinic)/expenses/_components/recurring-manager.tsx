"use client";

import { moroccoDay } from "@cabinova/morocco-time";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconCalendarClock, IconEdit, IconMoreVertical, IconPlus, IconRestore, IconSpinner, IconTimer, IconTrash } from "@/components/icons";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api-client";
import type { ExpenseType, RecurringExpense } from "@/lib/expenses";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { ChargeFields, type ChargeErrors, checkDraft, draftOf, NoteField } from "./charge-fields";

/** The charges that come back every month (Loyer, CNSS, internet…). */
export function RecurringManager({
	recurring,
	types,
	spaceName,
	multiSpace,
}: {
	recurring: RecurringExpense[];
	types: ExpenseType[];
	spaceName: string;
	multiSpace: boolean;
}) {
	const t = useTranslations("expenses.recurring");
	const [editing, setEditing] = useState<RecurringExpense | "new" | null>(null);
	const [removing, setRemoving] = useState<RecurringExpense | null>(null);

	return (
		<section className={FRAME}>
			<header className={FRAME_HEADER}>
				<h2 className="text-sm font-medium">{t("title")}</h2>
				<Button size="sm" onClick={() => setEditing("new")}>
					<IconPlus /> {t("new")}
				</Button>
			</header>
			{recurring.length === 0 ? (
				<div className={cn(SHEET, "grid place-items-center gap-1 px-6 py-14 text-center")}>
					<IconCalendarClock className="text-muted-foreground mb-2 size-6" />
					<p className="font-medium">{t("empty")}</p>
					<p className="text-muted-foreground max-w-sm text-sm">{t("emptyHint")}</p>
				</div>
			) : (
				<ul className={cn(SHEET, "divide-y")}>
					{recurring.map((r) => (
						<RecurringRow
							key={r.id}
							recurring={r}
							multiSpace={multiSpace}
							onEdit={() => setEditing(r)}
							onRemove={() => setRemoving(r)}
						/>
					))}
				</ul>
			)}
			<Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
				<DialogContent className="sm:max-w-lg">
					{editing && (
						<RecurringForm
							recurring={editing === "new" ? undefined : editing}
							types={types}
							spaceName={spaceName}
							onDone={() => setEditing(null)}
						/>
					)}
				</DialogContent>
			</Dialog>
			<RemoveDialog recurring={removing} onClose={() => setRemoving(null)} />
		</section>
	);
}

function RecurringRow({
	recurring: r,
	multiSpace,
	onEdit,
	onRemove,
}: {
	recurring: RecurringExpense;
	multiSpace: boolean;
	onEdit: () => void;
	onRemove: () => void;
}) {
	const t = useTranslations("expenses.recurring");
	const common = useTranslations("expenses");
	const format = useFormat();
	const router = useRouter();
	const [pending, setPending] = useState(false);

	const toggle = async () => {
		setPending(true);
		try {
			await api(`/recurring-expenses/${r.id}/active`, { method: "PUT", body: JSON.stringify({ active: !r.active }) });
			toast.success(r.active ? t("stoppedDone") : t("resumed"));
			router.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : common("error"));
		} finally {
			setPending(false);
		}
	};

	return (
		<li className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3", !r.active && "opacity-60")}>
			<div className="grid min-w-0 flex-1 gap-0.5">
				<p className="flex flex-wrap items-center gap-2 font-medium">
					<span className="truncate">
						{r.type.name} · {r.payee}
					</span>
					{!r.active && <Badge variant="outline">{t("stopped")}</Badge>}
					{r.active && r.pending > 0 && (
						<Link href="/expenses#dues">
							<Badge variant="destructive">{t("pending", { count: r.pending })}</Badge>
						</Link>
					)}
				</p>
				<p className="text-muted-foreground text-sm">
					{r.day >= 31 ? t("dayLast") : t("day", { day: r.day })} ·{" "}
					{t("since", { month: format.date(`${r.startMonth}-01`, { day: undefined }) })}
					{multiSpace && ` · ${r.space.name}`}
				</p>
				{r.nextDue && r.pending === 0 && (
					<p className="text-muted-foreground text-xs">{t("nextDue", { date: format.date(r.nextDue) })}</p>
				)}
			</div>
			<span className="font-medium tabular-nums">{t("perMonth", { amount: format.mad(r.amount) })}</span>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button variant="ghost" size="icon" className="size-8" disabled={pending} aria-label={`${r.type.name} · ${r.payee}`}>
						{pending ? <IconSpinner className="animate-spin" /> : <IconMoreVertical />}
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end">
					<DropdownMenuItem onSelect={onEdit}>
						<IconEdit /> {common("edit")}
					</DropdownMenuItem>
					<DropdownMenuItem onSelect={toggle}>
						{r.active ? <IconTimer /> : <IconRestore />} {r.active ? t("stop") : t("resume")}
					</DropdownMenuItem>
					<DropdownMenuSeparator />
					<DropdownMenuItem variant="destructive" onSelect={onRemove}>
						<IconTrash /> {common("delete")}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</li>
	);
}

function RecurringForm({
	recurring,
	types,
	spaceName,
	onDone,
}: {
	recurring?: RecurringExpense;
	types: ExpenseType[];
	spaceName: string;
	onDone: () => void;
}) {
	const t = useTranslations("expenses.recurring.dialog");
	const fields = useTranslations("expenses.dialog");
	const router = useRouter();
	const [draft, setDraft] = useState(() => draftOf(recurring));
	const [day, setDay] = useState(String(recurring?.day ?? 1));
	const [startMonth, setStartMonth] = useState(recurring?.startMonth ?? moroccoDay().slice(0, 7));
	const [errors, setErrors] = useState<ChargeErrors & { day?: string; startMonth?: string }>({});
	const [saving, setSaving] = useState(false);
	const set = (changes: Partial<typeof draft>) => {
		setDraft((d) => ({ ...d, ...changes }));
		setErrors({});
	};

	const save = async (e: React.FormEvent) => {
		e.preventDefault();
		const { errors: found, amount } = checkDraft(draft, fields);
		const dayValue = Number(day);
		const errs: typeof errors = { ...found };
		if (!Number.isInteger(dayValue) || dayValue < 1 || dayValue > 31) errs.day = t("dayHint");
		if (!/^\d{4}-\d{2}$/.test(startMonth)) errs.startMonth = t("startMonth");
		if (Object.keys(errs).length > 0) return setErrors(errs);
		setSaving(true);
		try {
			await api(recurring ? `/recurring-expenses/${recurring.id}` : "/recurring-expenses", {
				method: recurring ? "PUT" : "POST",
				body: JSON.stringify({ typeId: draft.typeId, payee: draft.payee, amount, note: draft.note, day: dayValue, startMonth }),
			});
			toast.success(recurring ? t("saved") : t("created"));
			onDone();
			router.refresh();
		} catch (err) {
			setErrors({ form: err instanceof Error ? err.message : String(err) });
		} finally {
			setSaving(false);
		}
	};

	return (
		<form onSubmit={save} noValidate className="grid gap-4">
			<DialogHeader>
				<DialogTitle>{recurring ? t("edit") : t("new")}</DialogTitle>
				<DialogDescription>{t("hint", { space: recurring?.space.name ?? spaceName })}</DialogDescription>
			</DialogHeader>
			<FieldGroup className="gap-4">
				<ChargeFields draft={draft} set={set} errors={errors} types={types} idPrefix="recurring" />
				<div className="grid gap-4 sm:grid-cols-2">
					<Field data-invalid={!!errors.day}>
						<FieldLabel htmlFor="recurring-day">{t("day")}</FieldLabel>
						<Input
							id="recurring-day"
							type="number"
							min={1}
							max={31}
							value={day}
							aria-invalid={!!errors.day}
							onChange={(e) => {
								setDay(e.target.value);
								setErrors({});
							}}
							className="tabular-nums"
						/>
						<FieldDescription>{t("dayHint")}</FieldDescription>
					</Field>
					<Field data-invalid={!!errors.startMonth}>
						<FieldLabel htmlFor="recurring-start">{t("startMonth")}</FieldLabel>
						<Input
							id="recurring-start"
							type="month"
							value={startMonth}
							aria-invalid={!!errors.startMonth}
							onChange={(e) => {
								setStartMonth(e.target.value);
								setErrors({});
							}}
						/>
					</Field>
				</div>
				<NoteField id="recurring-note" value={draft.note} onChange={(note) => set({ note })} />
			</FieldGroup>
			{errors.form && (
				<p role="alert" className="text-destructive text-sm">
					{errors.form}
				</p>
			)}
			<DialogFooter>
				<Button type="button" variant="outline" onClick={onDone}>
					{fields("cancel")}
				</Button>
				<Button type="submit" disabled={saving || types.length === 0}>
					{saving && <IconSpinner className="animate-spin" />} {recurring ? fields("save") : fields("create")}
				</Button>
			</DialogFooter>
		</form>
	);
}

function RemoveDialog({ recurring, onClose }: { recurring: RecurringExpense | null; onClose: () => void }) {
	const t = useTranslations("expenses.recurring");
	const common = useTranslations("expenses");
	const fields = useTranslations("expenses.dialog");
	const router = useRouter();
	const [deleting, setDeleting] = useState(false);
	const remove = async () => {
		if (!recurring) return;
		setDeleting(true);
		try {
			await api(`/recurring-expenses/${recurring.id}`, { method: "DELETE" });
			toast.success(t("deleted"));
			onClose();
			router.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : common("error"));
		} finally {
			setDeleting(false);
		}
	};
	return (
		<Dialog open={!!recurring} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>{recurring && t("deleteTitle", { name: `${recurring.type.name} · ${recurring.payee}` })}</DialogTitle>
					<DialogDescription>{t("deleteHint")}</DialogDescription>
				</DialogHeader>
				<DialogFooter>
					<Button variant="outline" onClick={onClose}>
						{fields("cancel")}
					</Button>
					<Button variant="destructive" disabled={deleting} onClick={remove}>
						{deleting ? <IconSpinner className="animate-spin" /> : <IconTrash />} {common("delete")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
