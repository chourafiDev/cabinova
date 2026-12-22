"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyValue } from "@/components/empty-value";
import { IconChevronLeft, IconChevronRight, IconEdit, IconPlus, IconSpinner, IconTrash } from "@/components/icons";
import { FRAME, SHEET } from "@/components/panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api-client";
import type { Expense, ExpensesPage, ExpenseType } from "@/lib/expenses";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { ExpenseDialog } from "./expense-dialog";
import { CabinovaMascot } from "@/components/cabinova-mascot";

export function NewExpenseButton({ types, spaceName }: { types: ExpenseType[]; spaceName: string }) {
	const t = useTranslations("expenses");
	const [open, setOpen] = useState(false);
	return (
		<>
			<Button size="sm" onClick={() => setOpen(true)}>
				<IconPlus /> {t("new")}
			</Button>
			<ExpenseDialog open={open} onOpenChange={setOpen} types={types} spaceName={spaceName} />
		</>
	);
}

/** The charges of the filter, latest paid first, 25 a page. */
export function ExpensesTable({
	data,
	filtered,
	spaceName,
	multiSpace,
}: {
	data: ExpensesPage;
	filtered: boolean;
	spaceName: string;
	multiSpace: boolean;
}) {
	const t = useTranslations("expenses");
	const [editing, setEditing] = useState<Expense | null>(null);
	const pathname = usePathname();
	const search = useSearchParams();
	const pageHref = (page: number) => {
		const params = new URLSearchParams(search);
		if (page > 1) params.set("page", String(page));
		else params.delete("page");
		return `${pathname}?${params}`;
	};

	if (data.data.length === 0) {
		return (
			<div className={FRAME}>
				<div className={cn(SHEET, "grid place-items-center gap-1 px-6 py-14 text-center")}>
					<CabinovaMascot size={72} />
					<p className="font-medium">{t("empty")}</p>
					<p className="text-muted-foreground max-w-sm text-sm">{filtered ? t("emptyFiltered") : t("emptyHint")}</p>
				</div>
			</div>
		);
	}

	return (
		<div className={FRAME}>
			<div className={SHEET}>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead className="ps-4">{t("col.paidOn")}</TableHead>
							<TableHead>{t("col.type")}</TableHead>
							<TableHead>{t("col.payee")}</TableHead>
							{multiSpace && <TableHead>{t("col.space")}</TableHead>}
							<TableHead>{t("col.note")}</TableHead>
							<TableHead className="text-end">{t("col.amount")}</TableHead>
							<TableHead className="w-24" />
						</TableRow>
					</TableHeader>
					<TableBody>
						{data.data.map((e) => (
							<ExpenseRow key={e.id} expense={e} multiSpace={multiSpace} onEdit={() => setEditing(e)} />
						))}
					</TableBody>
				</Table>
			</div>
			{data.pageCount > 1 && (
				<div className="flex items-center justify-end gap-2 px-2.5 pt-1.5 pb-0.5 text-sm">
					<span className="text-muted-foreground">{t("page", { page: data.page, count: data.pageCount })}</span>
					<Button asChild={data.page > 1} variant="outline" size="icon" className="size-8" disabled={data.page <= 1} aria-label={t("previous")}>
						{data.page > 1 ? (
							<Link href={pageHref(data.page - 1)} scroll={false}>
								<IconChevronLeft className="rtl:rotate-180" />
							</Link>
						) : (
							<IconChevronLeft className="rtl:rotate-180" />
						)}
					</Button>
					<Button asChild={data.page < data.pageCount} variant="outline" size="icon" className="size-8" disabled={data.page >= data.pageCount} aria-label={t("next")}>
						{data.page < data.pageCount ? (
							<Link href={pageHref(data.page + 1)} scroll={false}>
								<IconChevronRight className="rtl:rotate-180" />
							</Link>
						) : (
							<IconChevronRight className="rtl:rotate-180" />
						)}
					</Button>
				</div>
			)}
			<ExpenseDialog
				open={!!editing}
				onOpenChange={(open) => !open && setEditing(null)}
				expense={editing ?? undefined}
				types={data.types}
				spaceName={spaceName}
			/>
		</div>
	);
}

function ExpenseRow({ expense, multiSpace, onEdit }: { expense: Expense; multiSpace: boolean; onEdit: () => void }) {
	const t = useTranslations("expenses");
	const format = useFormat();
	const router = useRouter();
	const [confirming, setConfirming] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const name = `${expense.type.name} · ${expense.payee}`;

	const remove = async () => {
		setDeleting(true);
		try {
			await api(`/expenses/${expense.id}`, { method: "DELETE" });
			toast.success(t("deleted"));
			router.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("error"));
		} finally {
			setDeleting(false);
			setConfirming(false);
		}
	};

	return (
		<TableRow>
			<TableCell className="ps-4 whitespace-nowrap tabular-nums">{format.date(expense.paidOn, { month: "short" })}</TableCell>
			<TableCell>
				<span className="flex items-center gap-2 font-medium">
					{expense.type.name}
					{expense.recurring && (
						<Badge variant="secondary" className="font-normal">
							{t("recurringBadge")}
						</Badge>
					)}
				</span>
			</TableCell>
			<TableCell>{expense.payee}</TableCell>
			{multiSpace && <TableCell className="text-muted-foreground">{expense.space.name}</TableCell>}
			<TableCell className="text-muted-foreground max-w-64">
				{expense.note ? <span className="line-clamp-1" title={expense.note}>{expense.note}</span> : <EmptyValue />}
			</TableCell>
			<TableCell className="text-end font-medium whitespace-nowrap tabular-nums">{format.mad(expense.amount)}</TableCell>
			<TableCell className="pe-2">
				<span className="flex justify-end gap-1">
					<Button variant="ghost" size="icon" className="size-8" aria-label={t("editLabel", { name })} title={t("edit")} onClick={onEdit}>
						<IconEdit />
					</Button>
					{confirming ? (
						<Button variant="destructive" size="sm" className="h-8" disabled={deleting} onClick={remove} onBlur={() => setConfirming(false)}>
							{deleting ? <IconSpinner className="animate-spin" /> : <IconTrash />} {t("confirmDelete")}
						</Button>
					) : (
						<Button
							variant="ghost"
							size="icon"
							className="text-destructive hover:text-destructive size-8"
							aria-label={t("deleteLabel", { name })}
							title={t("delete")}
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
