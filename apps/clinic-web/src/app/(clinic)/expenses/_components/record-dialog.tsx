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
import type { DueExpense } from "@/lib/expenses";
import { parseMad, toInput } from "@/lib/payments";
import { useFormat } from "@/lib/use-format";
import { MoneyInput } from "./charge-fields";

/** Records one due month of a recurring charge: its amount and today, both editable. */
export function RecordDialog({ due, onClose }: { due: DueExpense | null; onClose: () => void }) {
	return (
		<Dialog open={!!due} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-md">{due && <RecordForm due={due} onDone={onClose} />}</DialogContent>
		</Dialog>
	);
}

function RecordForm({ due, onDone }: { due: DueExpense; onDone: () => void }) {
	const t = useTranslations("expenses.dues");
	const errorsT = useTranslations("expenses.dialog.errors");
	const format = useFormat();
	const router = useRouter();
	const [amount, setAmount] = useState(toInput(due.amount));
	const [paidOn, setPaidOn] = useState(moroccoDay());
	const [error, setError] = useState<{ amount?: string; form?: string }>({});
	const [saving, setSaving] = useState(false);

	const save = async (e: React.FormEvent) => {
		e.preventDefault();
		const value = parseMad(amount);
		if (value === null || value <= 0) return setError({ amount: errorsT("amount") });
		setSaving(true);
		try {
			await api(`/recurring-expenses/${due.recurringId}/record`, {
				method: "POST",
				body: JSON.stringify({ month: due.month, amount: value, paidOn: paidOn || undefined }),
			});
			toast.success(t("recorded"));
			onDone();
			router.refresh();
		} catch (err) {
			setError({ form: err instanceof Error ? err.message : String(err) });
		} finally {
			setSaving(false);
		}
	};

	return (
		<form onSubmit={save} noValidate className="grid gap-4">
			<DialogHeader>
				<DialogTitle>{t("dialog.title", { name: `${due.type} · ${due.payee}` })}</DialogTitle>
				<DialogDescription className="first-letter:uppercase">
					{t("dialog.hint", {
						month: format.date(`${due.month}-01`, { day: undefined }),
						date: format.date(due.dueOn),
					})}
				</DialogDescription>
			</DialogHeader>
			<FieldGroup className="gap-4">
				<div className="grid gap-4 sm:grid-cols-2">
					<Field data-invalid={!!error.amount}>
						<FieldLabel htmlFor="record-amount">{t("dialog.amount")}</FieldLabel>
						<MoneyInput id="record-amount" value={amount} invalid={!!error.amount} onChange={(v) => {
							setAmount(v);
							setError({});
						}} />
						<FieldError>{error.amount}</FieldError>
					</Field>
					<Field>
						<FieldLabel htmlFor="record-paid-on">{t("dialog.paidOn")}</FieldLabel>
						<DatePicker id="record-paid-on" value={paidOn} onChange={setPaidOn} max={moroccoDay()} />
					</Field>
				</div>
			</FieldGroup>
			{error.form && (
				<p role="alert" className="text-destructive text-sm">
					{error.form}
				</p>
			)}
			<DialogFooter>
				<Button type="button" variant="outline" onClick={onDone}>
					{t("dialog.cancel")}
				</Button>
				<Button type="submit" disabled={saving}>
					{saving && <IconSpinner className="animate-spin" />} {t("dialog.save")}
				</Button>
			</DialogFooter>
		</form>
	);
}
