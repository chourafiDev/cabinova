"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ExpenseType } from "@/lib/expenses";
import { parseMad, toInput } from "@/lib/payments";

/** What a charge and a recurring charge share: type, payee, amount, note. */
export type ChargeDraft = { typeId: string; payee: string; amount: string; note: string };
export type ChargeErrors = Partial<Record<"typeId" | "payee" | "amount" | "paidOn" | "form", string>>;

export const draftOf = (c?: { type: { id: string }; payee: string; amount: number; note: string | null }): ChargeDraft => ({
	typeId: c?.type.id ?? "",
	payee: c?.payee ?? "",
	amount: c ? toInput(c.amount) : "",
	note: c?.note ?? "",
});

/** The checks the API makes, said before sending; null when the draft is fine. */
export function checkDraft(draft: ChargeDraft, t: (key: string) => string): { errors: ChargeErrors; amount: number | null } {
	const errors: ChargeErrors = {};
	const amount = parseMad(draft.amount);
	if (!draft.typeId) errors.typeId = t("errors.type");
	if (draft.payee.trim().length < 2) errors.payee = t("errors.payee");
	if (amount === null || amount <= 0) errors.amount = t("errors.amount");
	return { errors, amount };
}

/** An amount in MAD, typed "250" or "250,50". */
export function MoneyInput({
	id,
	value,
	onChange,
	invalid,
	placeholder,
}: {
	id: string;
	value: string;
	onChange: (value: string) => void;
	invalid?: boolean;
	placeholder?: string;
}) {
	return (
		<div className="relative">
			<Input
				id={id}
				inputMode="decimal"
				value={value}
				placeholder={placeholder ?? "0"}
				aria-invalid={invalid}
				onChange={(e) => onChange(e.target.value)}
				className="pe-12 text-end tabular-nums"
			/>
			<span className="text-muted-foreground pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-xs">MAD</span>
		</div>
	);
}

export function ChargeFields({
	draft,
	set,
	errors,
	types,
	idPrefix,
}: {
	draft: ChargeDraft;
	set: (changes: Partial<ChargeDraft>) => void;
	errors: ChargeErrors;
	types: ExpenseType[];
	idPrefix: string;
}) {
	const t = useTranslations("expenses.dialog");
	const pickType = (typeId: string) => {
		const type = types.find((x) => x.id === typeId);
		// The type's usual amount, unless one was typed already.
		set({ typeId, ...(type?.defaultAmount && !draft.amount ? { amount: toInput(type.defaultAmount) } : {}) });
	};
	return (
		<>
			<div className="grid gap-4 sm:grid-cols-2">
				<Field data-invalid={!!errors.typeId}>
					<FieldLabel htmlFor={`${idPrefix}-type`}>{t("type")}</FieldLabel>
					{types.length === 0 ? (
						<p className="text-muted-foreground text-sm">
							{t("noTypes")}{" "}
							<Link href="/expenses/types" className="text-primary font-medium hover:underline">
								{t("manageTypes")}
							</Link>
						</p>
					) : (
						<Select value={draft.typeId} onValueChange={pickType}>
							<SelectTrigger id={`${idPrefix}-type`} className="w-full" aria-invalid={!!errors.typeId}>
								<SelectValue placeholder={t("typePlaceholder")} />
							</SelectTrigger>
							<SelectContent>
								{types.map((type) => (
									<SelectItem key={type.id} value={type.id}>
										{type.name}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					)}
					<FieldError>{errors.typeId}</FieldError>
				</Field>
				<Field data-invalid={!!errors.amount}>
					<FieldLabel htmlFor={`${idPrefix}-amount`}>{t("amount")}</FieldLabel>
					<MoneyInput id={`${idPrefix}-amount`} value={draft.amount} invalid={!!errors.amount} onChange={(amount) => set({ amount })} />
					<FieldError>{errors.amount}</FieldError>
				</Field>
			</div>
			<Field data-invalid={!!errors.payee}>
				<FieldLabel htmlFor={`${idPrefix}-payee`}>{t("payee")}</FieldLabel>
				<Input
					id={`${idPrefix}-payee`}
					maxLength={120}
					placeholder={t("payeePlaceholder")}
					value={draft.payee}
					aria-invalid={!!errors.payee}
					onChange={(e) => set({ payee: e.target.value })}
				/>
				<FieldError>{errors.payee}</FieldError>
			</Field>
		</>
	);
}

export function NoteField({ value, onChange, id }: { value: string; onChange: (value: string) => void; id: string }) {
	const t = useTranslations("expenses.dialog");
	return (
		<Field>
			<FieldLabel htmlFor={id}>{t("note")}</FieldLabel>
			<Textarea id={id} rows={2} maxLength={500} placeholder={t("notePlaceholder")} value={value} onChange={(e) => onChange(e.target.value)} />
		</Field>
	);
}
