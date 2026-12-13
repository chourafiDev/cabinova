"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconCheck, IconClose, IconPlus, IconSpinner } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";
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

const NEW_TYPE = "__new";

export function ChargeFields({
	draft,
	set,
	errors,
	types: initialTypes,
	idPrefix,
}: {
	draft: ChargeDraft;
	set: (changes: Partial<ChargeDraft>) => void;
	errors: ChargeErrors;
	types: ExpenseType[];
	idPrefix: string;
}) {
	const t = useTranslations("expenses.dialog");
	// Types created here, without leaving the dialog.
	const [added, setAdded] = useState<ExpenseType[]>([]);
	const types = [...initialTypes, ...added.filter((a) => !initialTypes.some((x) => x.id === a.id))];
	const [creating, setCreating] = useState(types.length === 0);
	const choose = (type: ExpenseType) =>
		// The type's usual amount, unless one was typed already.
		set({ typeId: type.id, ...(type.defaultAmount && !draft.amount ? { amount: toInput(type.defaultAmount) } : {}) });
	const pickType = (typeId: string) => {
		if (typeId === NEW_TYPE) return setCreating(true);
		const type = types.find((x) => x.id === typeId);
		if (type) choose(type);
	};
	return (
		<>
			<div className="grid gap-4 sm:grid-cols-2">
				<Field data-invalid={!!errors.typeId}>
					<FieldLabel htmlFor={`${idPrefix}-type`}>{t("type")}</FieldLabel>
					{creating ? (
						<NewTypeInline
							id={`${idPrefix}-type`}
							canCancel={types.length > 0}
							onCancel={() => setCreating(false)}
							onCreated={(type) => {
								setAdded((list) => [...list, type]);
								setCreating(false);
								choose(type);
							}}
						/>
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
								{types.length > 0 && <SelectSeparator />}
								<SelectItem value={NEW_TYPE} className="text-primary">
									<IconPlus className="text-primary" /> {t("newType")}
								</SelectItem>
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

/**
 * A type created inside the charge dialog: its name (Entrée adds it, Échap
 * cancels); the usual amount can be set later in Types de charges. No
 * nested <form>: the dialog's own form would catch Enter.
 */
function NewTypeInline({
	id,
	canCancel,
	onCancel,
	onCreated,
}: {
	id: string;
	canCancel: boolean;
	onCancel: () => void;
	onCreated: (type: ExpenseType) => void;
}) {
	const t = useTranslations("expenses.dialog");
	const router = useRouter();
	const [name, setName] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);

	const create = async () => {
		if (name.trim().length < 2) return setError(t("newTypeError"));
		setSaving(true);
		setError(null);
		try {
			const type = await api<ExpenseType>("/expense-types", { method: "POST", body: JSON.stringify({ name }) });
			toast.success(t("newTypeCreated", { name: type.name }));
			onCreated(type);
			// The filters and Types de charges know it too.
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : String(err));
		} finally {
			setSaving(false);
		}
	};

	return (
		<div className="grid gap-1.5">
			<div className="flex gap-1.5">
				<Input
					id={id}
					autoFocus
					maxLength={80}
					placeholder={t("newTypePlaceholder")}
					value={name}
					aria-invalid={!!error}
					onChange={(e) => {
						setName(e.target.value);
						setError(null);
					}}
					onKeyDown={(e) => {
						if (e.key === "Enter") {
							e.preventDefault();
							void create();
						}
						if (e.key === "Escape" && canCancel) {
							e.preventDefault();
							e.stopPropagation();
							onCancel();
						}
					}}
				/>
				{canCancel && (
					<Button type="button" variant="ghost" size="icon" className="shrink-0" aria-label={t("cancel")} onClick={onCancel}>
						<IconClose />
					</Button>
				)}
				<Button type="button" size="icon" className="shrink-0" disabled={saving} aria-label={t("newTypeAdd")} title={t("newTypeAdd")} onClick={() => void create()}>
					{saving ? <IconSpinner className="animate-spin" /> : <IconCheck />}
				</Button>
			</div>
			{error ? (
				<p className="text-destructive text-xs">{error}</p>
			) : (
				!canCancel && <p className="text-muted-foreground text-xs">{t("noTypes")}</p>
			)}
		</div>
	);
}
