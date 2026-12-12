"use client";

import { moroccoDay } from "@cabinova/morocco-time";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { DatePicker } from "@/components/date-picker";
import { IconSpinner } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { api } from "@/lib/api-client";
import type { Expense, ExpenseType } from "@/lib/expenses";
import { ChargeFields, type ChargeErrors, checkDraft, draftOf, NoteField } from "./charge-fields";

/** Adds a charge to the current space, or edits one. */
export function ExpenseDialog({
	open,
	onOpenChange,
	expense,
	types,
	spaceName,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	expense?: Expense;
	types: ExpenseType[];
	spaceName: string;
}) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-lg">
				{open && <ExpenseForm expense={expense} types={types} spaceName={spaceName} onDone={() => onOpenChange(false)} />}
			</DialogContent>
		</Dialog>
	);
}

function ExpenseForm({
	expense,
	types,
	spaceName,
	onDone,
}: {
	expense?: Expense;
	types: ExpenseType[];
	spaceName: string;
	onDone: () => void;
}) {
	const router = useRouter();
	const t = useTranslations("expenses.dialog");
	const [draft, setDraft] = useState(() => draftOf(expense));
	const [paidOn, setPaidOn] = useState(expense?.paidOn ?? moroccoDay());
	const [errors, setErrors] = useState<ChargeErrors>({});
	const [saving, setSaving] = useState(false);
	const set = (changes: Partial<typeof draft>) => {
		setDraft((d) => ({ ...d, ...changes }));
		setErrors((e) => {
			const next = { ...e, form: undefined };
			for (const k of Object.keys(changes)) delete next[k as keyof ChargeErrors];
			return next;
		});
	};

	const save = async (e: React.FormEvent) => {
		e.preventDefault();
		const { errors: found, amount } = checkDraft(draft, t);
		if (!paidOn) found.paidOn = t("errors.paidOn");
		if (Object.keys(found).length > 0) return setErrors(found);
		setSaving(true);
		try {
			await api(expense ? `/expenses/${expense.id}` : "/expenses", {
				method: expense ? "PUT" : "POST",
				body: JSON.stringify({ typeId: draft.typeId, payee: draft.payee, amount, paidOn, note: draft.note }),
			});
			toast.success(expense ? t("saved") : t("created"));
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
				<DialogTitle>{expense ? t("edit") : t("new")}</DialogTitle>
				<DialogDescription>{t(expense ? "hintEdit" : "hint", { space: expense?.space.name ?? spaceName })}</DialogDescription>
			</DialogHeader>
			<FieldGroup className="gap-4">
				<ChargeFields draft={draft} set={set} errors={errors} types={types} idPrefix="expense" />
				<Field data-invalid={!!errors.paidOn}>
					<FieldLabel htmlFor="expense-paid-on">{t("paidOn")}</FieldLabel>
					<DatePicker id="expense-paid-on" value={paidOn} onChange={setPaidOn} max={moroccoDay()} invalid={!!errors.paidOn} />
					<FieldError>{errors.paidOn}</FieldError>
				</Field>
				<NoteField id="expense-note" value={draft.note} onChange={(note) => set({ note })} />
			</FieldGroup>
			{errors.form && (
				<p role="alert" className="text-destructive text-sm">
					{errors.form}
				</p>
			)}
			<DialogFooter>
				<Button type="button" variant="outline" onClick={onDone}>
					{t("cancel")}
				</Button>
				<Button type="submit" disabled={saving || types.length === 0}>
					{saving && <IconSpinner className="animate-spin" />} {expense ? t("save") : t("create")}
				</Button>
			</DialogFooter>
		</form>
	);
}
