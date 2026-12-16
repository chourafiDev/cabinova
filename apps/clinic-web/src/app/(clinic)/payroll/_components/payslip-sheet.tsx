"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconPlus, IconSpinner, IconTrash } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SHEET_AT_END, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";
import { ADDITIONS, COUNTED, ITEM_TYPES, type ItemType, type Payslip, payslipTotals } from "@/lib/hr";
import { parseMad, toInput } from "@/lib/payments";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { MoneyInput } from "../../expenses/_components/charge-fields";

/** An item as typed: amounts as text until saved. */
type Draft = { type: ItemType; label: string; quantity: string; amount: string };

/** Typed "250,50" → centimes; empty → 0; null when it isn't an amount. */
const centimes = (v: string) => (v.trim() ? parseMad(v) : 0);
const quantityOf = (v: string) => {
	const clean = v.trim().replace(",", ".");
	return clean && /^\d+(\.\d{1,2})?$/.test(clean) ? Number(clean) : null;
};

/**
 * Edits one payslip of a draft month: base salary, CNSS and income tax
 * (typed by hand), the month's items (bonuses, overtime, unpaid absences,
 * advances), with gross and net worked out as one types.
 */
export function PayslipSheet({ payslip, month, onClose }: { payslip: Payslip | null; month: string; onClose: () => void }) {
	return (
		<Sheet open={payslip !== null} onOpenChange={(o) => !o && onClose()}>
			<SheetContent className={`w-full gap-0 data-[side=right]:sm:max-w-xl ${SHEET_AT_END}`}>
				{/* Remounted per payslip: the fields start from its saved values. */}
				{payslip && <PayslipForm key={payslip.id} payslip={payslip} month={month} onClose={onClose} />}
			</SheetContent>
		</Sheet>
	);
}

function PayslipForm({ payslip, month, onClose }: { payslip: Payslip; month: string; onClose: () => void }) {
	const t = useTranslations("hr.payroll.sheet");
	const fmt = useFormat();
	const router = useRouter();
	const [base, setBase] = useState(toInput(payslip.baseSalary));
	const [cnss, setCnss] = useState(payslip.cnss ? toInput(payslip.cnss) : "");
	const [incomeTax, setIncomeTax] = useState(payslip.incomeTax ? toInput(payslip.incomeTax) : "");
	const [note, setNote] = useState(payslip.note ?? "");
	const [items, setItems] = useState<Draft[]>(
		payslip.items.map((i) => ({
			type: i.type,
			label: i.label,
			quantity: i.quantity === null ? "" : String(i.quantity).replace(".", ","),
			amount: toInput(i.amount),
		})),
	);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const totals = payslipTotals({
		baseSalary: centimes(base) ?? 0,
		cnss: centimes(cnss) ?? 0,
		incomeTax: centimes(incomeTax) ?? 0,
		items: items.map((i) => ({ type: i.type, amount: centimes(i.amount) ?? 0 })),
	});

	const set = (index: number, patch: Partial<Draft>) => setItems((list) => list.map((i, j) => (j === index ? { ...i, ...patch } : i)));

	const save = async (e: React.FormEvent) => {
		e.preventDefault();
		const amounts = [base, cnss, incomeTax, ...items.map((i) => i.amount)].map(centimes);
		if (amounts.some((a) => a === null)) return setError(t("errors.amount"));
		if (items.some((i) => i.label.trim().length < 2)) return setError(t("errors.label"));
		setError(null);
		setBusy(true);
		try {
			await api(`/payroll/payslips/${payslip.id}`, {
				method: "PUT",
				body: JSON.stringify({
					baseSalary: centimes(base),
					cnss: centimes(cnss),
					incomeTax: centimes(incomeTax),
					note,
					items: items.map((i) => ({
						type: i.type,
						label: i.label.trim(),
						quantity: COUNTED.includes(i.type) ? quantityOf(i.quantity) : null,
						amount: centimes(i.amount),
					})),
				}),
			});
			toast.success(t("saved"));
			onClose();
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : String(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<form onSubmit={save} noValidate className="flex min-h-0 flex-1 flex-col">
			<SheetHeader className="border-b">
				<SheetTitle>{t("title", { name: payslip.name })}</SheetTitle>
				<SheetDescription>{t("description", { position: payslip.position, month })}</SheetDescription>
			</SheetHeader>

			<div className="grid min-h-0 flex-1 content-start gap-6 overflow-y-auto p-3">
				<div className="grid gap-4 sm:grid-cols-3">
					<Field>
						<FieldLabel htmlFor="payslip-base">{t("base")}</FieldLabel>
						<MoneyInput id="payslip-base" value={base} onChange={setBase} />
					</Field>
					<Field>
						<FieldLabel htmlFor="payslip-cnss">{t("cnss")}</FieldLabel>
						<MoneyInput id="payslip-cnss" value={cnss} onChange={setCnss} />
					</Field>
					<Field>
						<FieldLabel htmlFor="payslip-tax">{t("incomeTax")}</FieldLabel>
						<MoneyInput id="payslip-tax" value={incomeTax} onChange={setIncomeTax} />
					</Field>
					<FieldDescription className="-mt-2 sm:col-span-3">{t("deductionsHint")}</FieldDescription>
				</div>

				<div className="grid gap-2">
					<div className="flex items-center justify-between gap-2">
						<p className="text-sm font-medium">{t("items")}</p>
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={items.length >= 30}
							onClick={() => setItems((list) => [...list, { type: "bonus", label: "", quantity: "", amount: "" }])}
						>
							<IconPlus /> {t("add")}
						</Button>
					</div>
					<p className="text-muted-foreground text-xs">{t("itemsHint")}</p>
					{items.length > 0 && (
						<ul className="divide-y rounded-lg border">
							{items.map((item, i) => (
								<li
									key={i}
									className="grid grid-cols-2 gap-2 p-2.5 sm:grid-cols-[9rem_minmax(0,1fr)_4.5rem_7.5rem_auto] sm:items-center"
								>
									<Select value={item.type} onValueChange={(type) => set(i, { type: type as ItemType })}>
										<SelectTrigger className="w-full" aria-label={t("type")}>
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											{ITEM_TYPES.map((type) => (
												<SelectItem key={type} value={type}>
													{t(`types.${type}`)}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
									<Input
										value={item.label}
										onChange={(e) => set(i, { label: e.target.value })}
										placeholder={t(`placeholder.${item.type}`)}
										aria-label={t("label")}
										maxLength={120}
									/>
									<Input
										inputMode="decimal"
										value={COUNTED.includes(item.type) ? item.quantity : ""}
										onChange={(e) => set(i, { quantity: e.target.value })}
										placeholder={item.type === "overtime" || item.type === "absence" ? t(`unit.${item.type}`) : t("quantity")}
										aria-label={t("quantity")}
										disabled={!COUNTED.includes(item.type)}
										className="text-end tabular-nums"
									/>
									<div className={cn(ADDITIONS.includes(item.type) ? "[&_input]:text-green" : "[&_input]:text-destructive")}>
										<MoneyInput id={`payslip-item-${i}`} value={item.amount} onChange={(amount) => set(i, { amount })} />
									</div>
									<Button
										type="button"
										variant="ghost"
										size="icon"
										className="text-destructive hover:text-destructive size-8 justify-self-end"
										aria-label={t("remove", { label: item.label || t(`types.${item.type}`) })}
										title={t("remove", { label: item.label || t(`types.${item.type}`) })}
										onClick={() => setItems((list) => list.filter((_, j) => j !== i))}
									>
										<IconTrash />
									</Button>
								</li>
							))}
						</ul>
					)}
				</div>

				<Field>
					<FieldLabel htmlFor="payslip-note">{t("note")}</FieldLabel>
					<Textarea id="payslip-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
				</Field>

				{error && (
					<p role="alert" className="text-destructive text-sm">
						{error}
					</p>
				)}
			</div>

			<SheetFooter className="grid gap-3 sm:flex sm:items-center sm:justify-between">
				<dl className="flex gap-3 text-sm">
					<div className="grid">
						<dt className="text-muted-foreground text-xs">{t("gross")}</dt>
						<dd className="font-semibold tabular-nums">{fmt.mad(totals.gross)}</dd>
					</div>
					<div className="grid">
						<dt className="text-muted-foreground text-xs">{t("net")}</dt>
						<dd className={cn("text-brand font-semibold tabular-nums", totals.net < 0 && "text-destructive")}>{fmt.mad(totals.net)}</dd>
					</div>
				</dl>
				<div className="flex justify-end gap-2">
					<Button type="button" variant="outline" onClick={onClose}>
						{t("cancel")}
					</Button>
					<Button type="submit" disabled={busy}>
						{busy && <IconSpinner className="animate-spin" />} {t("save")}
					</Button>
				</div>
			</SheetFooter>
		</form>
	);
}
