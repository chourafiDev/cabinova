"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyValue } from "@/components/empty-value";
import { IconEdit, IconPlus, IconSpinner, IconTrash } from "@/components/icons";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api-client";
import type { ExpenseTypeRow } from "@/lib/expenses";
import { parseMad, toInput } from "@/lib/payments";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { MoneyInput } from "./charge-fields";
import { CabinovaMascot } from "@/components/cabinova-mascot";

/** The cabinet's one list of charge types, each with its usual amount. */
export function TypesManager({ types }: { types: ExpenseTypeRow[] }) {
	const t = useTranslations("expenses.types");
	const [editing, setEditing] = useState<ExpenseTypeRow | "new" | null>(null);

	return (
		<section className={FRAME}>
			<header className={FRAME_HEADER}>
				<h2 className="text-sm font-medium">{t("title")}</h2>
				<Button size="sm" onClick={() => setEditing("new")}>
					<IconPlus /> {t("new")}
				</Button>
			</header>
			{types.length === 0 ? (
				<div className={cn(SHEET, "grid place-items-center gap-1 px-6 py-14 text-center")}>
					<CabinovaMascot size={72} />
					<p className="font-medium">{t("empty")}</p>
					<p className="text-muted-foreground max-w-sm text-sm">{t("emptyHint")}</p>
				</div>
			) : (
				<div className={SHEET}>
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead className="ps-4">{t("name")}</TableHead>
								<TableHead className="text-end">{t("defaultAmount")}</TableHead>
								<TableHead />
								<TableHead className="w-24" />
							</TableRow>
						</TableHeader>
						<TableBody>
							{types.map((type) => (
								<TypeRow key={type.id} type={type} onEdit={() => setEditing(type)} />
							))}
						</TableBody>
					</Table>
				</div>
			)}
			<Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
				<DialogContent className="sm:max-w-md">
					{editing && <TypeForm type={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />}
				</DialogContent>
			</Dialog>
		</section>
	);
}

function TypeRow({ type, onEdit }: { type: ExpenseTypeRow; onEdit: () => void }) {
	const t = useTranslations("expenses.types");
	const common = useTranslations("expenses");
	const format = useFormat();
	const router = useRouter();
	const [confirming, setConfirming] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const inUse = type.expenses + type.recurring > 0;

	const remove = async () => {
		setDeleting(true);
		try {
			await api(`/expense-types/${type.id}`, { method: "DELETE" });
			toast.success(t("deleted", { name: type.name }));
			router.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : common("error"));
		} finally {
			setDeleting(false);
			setConfirming(false);
		}
	};

	return (
		<TableRow>
			<TableCell className="ps-4 font-medium">{type.name}</TableCell>
			<TableCell className="text-end tabular-nums">
				{type.defaultAmount ? format.mad(type.defaultAmount) : <EmptyValue />}
			</TableCell>
			<TableCell className="text-muted-foreground text-sm">
				{t("uses", { count: type.expenses })} {t("recurringUses", { count: type.recurring })}
			</TableCell>
			<TableCell className="pe-2">
				<span className="flex justify-end gap-1">
					<Button variant="ghost" size="icon" className="size-8" aria-label={t("editLabel", { name: type.name })} title={common("edit")} onClick={onEdit}>
						<IconEdit />
					</Button>
					{confirming ? (
						<Button variant="destructive" size="sm" className="h-8" disabled={deleting} onClick={remove} onBlur={() => setConfirming(false)}>
							{deleting ? <IconSpinner className="animate-spin" /> : <IconTrash />} {common("confirmDelete")}
						</Button>
					) : (
						<Button
							variant="ghost"
							size="icon"
							className="text-destructive hover:text-destructive size-8"
							disabled={inUse}
							aria-label={t("deleteLabel", { name: type.name })}
							title={inUse ? t("inUse") : common("delete")}
							onClick={() => setConfirming(true)}
						>
							<IconTrash />
						</Button>
					)}
				</span>
			</TableCell>
		</TableRow>
	);
}

function TypeForm({ type, onDone }: { type?: ExpenseTypeRow; onDone: () => void }) {
	const t = useTranslations("expenses.types");
	const router = useRouter();
	const [name, setName] = useState(type?.name ?? "");
	const [amount, setAmount] = useState(type?.defaultAmount ? toInput(type.defaultAmount) : "");
	const [errors, setErrors] = useState<{ name?: string; amount?: string; form?: string }>({});
	const [saving, setSaving] = useState(false);

	const save = async (e: React.FormEvent) => {
		e.preventDefault();
		const value = amount.trim() ? parseMad(amount) : null;
		const found: typeof errors = {};
		if (name.trim().length < 2) found.name = t("nameError");
		if (amount.trim() && (value === null || value <= 0)) found.amount = t("amountError");
		if (Object.keys(found).length > 0) return setErrors(found);
		setSaving(true);
		try {
			await api(type ? `/expense-types/${type.id}` : "/expense-types", {
				method: type ? "PUT" : "POST",
				body: JSON.stringify({ name, defaultAmount: value }),
			});
			toast.success(type ? t("saved") : t("created", { name: name.trim() }));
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
				<DialogTitle>{type ? type.name : t("new")}</DialogTitle>
				<DialogDescription className="sr-only">{t("title")}</DialogDescription>
			</DialogHeader>
			<FieldGroup className="gap-4">
				<Field data-invalid={!!errors.name}>
					<FieldLabel htmlFor="type-name">{t("name")}</FieldLabel>
					<Input
						id="type-name"
						autoFocus
						maxLength={80}
						placeholder={t("namePlaceholder")}
						value={name}
						aria-invalid={!!errors.name}
						onChange={(e) => {
							setName(e.target.value);
							setErrors({});
						}}
					/>
					<FieldError>{errors.name}</FieldError>
				</Field>
				<Field data-invalid={!!errors.amount}>
					<FieldLabel htmlFor="type-amount">{t("defaultAmount")}</FieldLabel>
					<MoneyInput
						id="type-amount"
						value={amount}
						invalid={!!errors.amount}
						onChange={(v) => {
							setAmount(v);
							setErrors({});
						}}
					/>
					{errors.amount ? <FieldError>{errors.amount}</FieldError> : <FieldDescription>{t("defaultAmountHint")}</FieldDescription>}
				</Field>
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
				<Button type="submit" disabled={saving}>
					{saving && <IconSpinner className="animate-spin" />} {t("save")}
				</Button>
			</DialogFooter>
		</form>
	);
}
