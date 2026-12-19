"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconEdit, IconPlus, IconSpinner, IconTrash } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type Model = { id: string; name: string };

/** The text a rich body shows on one line (a model's preview in the list). */
export const plainText = (html: string | null) =>
	(html ?? "")
		.replace(/<\/(p|li)>/g, " ")
		.replace(/<[^>]+>/g, "")
		.replace(/&nbsp;/g, " ")
		.replace(/&amp;/g, "&")
		.replace(/\s+/g, " ")
		.trim();

/**
 * A doctor's own models of one kind: the list (name, a line of what it
 * holds, edit, delete), and the form to write one. The same for every kind —
 * only the editor, the API and the words change.
 *
 * `ns`: the messages (new, empty, name, namePlaceholder, nameError, edit,
 * delete, confirmDelete, deleted, saved, error, cancel, save).
 */
export function ModelsManager<M extends Model, D>({
	ns,
	queryKey,
	url,
	create,
	toDraft,
	toPayload,
	preview,
	Editor,
	enabled = true,
}: {
	ns: string;
	queryKey: readonly unknown[];
	/** The list's address; `${url}/${id}` for one. */
	url: string;
	/** Sent with a new model only (its kind). */
	create?: Record<string, unknown>;
	toDraft: (model: M | null) => D;
	toPayload: (draft: D) => Record<string, unknown>;
	/** One line of what the model holds. */
	preview: (model: M) => string;
	Editor: React.ComponentType<{ value: D; onChange: (value: D) => void }>;
	enabled?: boolean;
}) {
	const t = useTranslations(ns);
	const list = `${url}${create?.kind ? `?kind=${create.kind}` : ""}`;
	const models = useQuery({ queryKey, queryFn: () => api<M[]>(list), enabled });
	// null: the list; "new" or a model: its form.
	const [editing, setEditing] = useState<M | "new" | null>(null);

	if (editing) {
		return (
			<ModelForm
				key={editing === "new" ? "new" : editing.id}
				ns={ns}
				model={editing === "new" ? null : editing}
				queryKey={queryKey}
				url={url}
				create={create}
				toDraft={toDraft}
				toPayload={toPayload}
				Editor={Editor}
				onDone={() => setEditing(null)}
			/>
		);
	}
	return (
		<div className="grid gap-3">
			<Button className="w-fit" onClick={() => setEditing("new")}>
				<IconPlus /> {t("new")}
			</Button>
			{models.isPending ? (
				<Skeleton className="h-24" />
			) : models.isError ? (
				<p className="text-destructive text-sm">{t("error")}</p>
			) : !models.data.length ? (
				<p className="text-muted-foreground rounded-lg border border-dashed p-4 text-center text-sm">{t("empty")}</p>
			) : (
				<ul className="divide-y rounded-lg border">
					{models.data.map((m) => (
						<ModelRow key={m.id} ns={ns} model={m} queryKey={queryKey} url={url} preview={preview(m)} onEdit={() => setEditing(m)} />
					))}
				</ul>
			)}
		</div>
	);
}

function ModelRow<M extends Model>({
	ns,
	model,
	queryKey,
	url,
	preview,
	onEdit,
}: {
	ns: string;
	model: M;
	queryKey: readonly unknown[];
	url: string;
	preview: string;
	onEdit: () => void;
}) {
	const t = useTranslations(ns);
	const queryClient = useQueryClient();
	const [confirming, setConfirming] = useState(false);
	const [pending, setPending] = useState(false);

	const remove = async () => {
		setPending(true);
		try {
			await api(`${url}/${model.id}`, { method: "DELETE" });
			await queryClient.invalidateQueries({ queryKey });
			toast.success(t("deleted", { name: model.name }));
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("error"));
		} finally {
			setPending(false);
			setConfirming(false);
		}
	};

	return (
		<li className="flex items-center gap-2 px-3 py-2.5">
			<button type="button" onClick={onEdit} className="grid min-w-0 flex-1 text-start">
				<span className="truncate text-sm font-medium">{model.name}</span>
				{preview && <span className="text-muted-foreground truncate text-xs">{preview}</span>}
			</button>
			<Button variant="ghost" size="icon" className="size-8" aria-label={t("edit", { name: model.name })} onClick={onEdit}>
				<IconEdit />
			</Button>
			{confirming ? (
				<Button variant="destructive" size="sm" className="h-8" disabled={pending} onClick={remove} onBlur={() => setConfirming(false)}>
					{pending ? <IconSpinner className="animate-spin" /> : <IconTrash />} {t("confirmDelete")}
				</Button>
			) : (
				<Button
					variant="ghost"
					size="icon"
					className="text-destructive hover:text-destructive size-8"
					aria-label={t("delete", { name: model.name })}
					onClick={() => setConfirming(true)}
				>
					<IconTrash />
				</Button>
			)}
		</li>
	);
}

function ModelForm<M extends Model, D>({
	ns,
	model,
	queryKey,
	url,
	create,
	toDraft,
	toPayload,
	Editor,
	onDone,
}: {
	ns: string;
	model: M | null;
	queryKey: readonly unknown[];
	url: string;
	create?: Record<string, unknown>;
	toDraft: (model: M | null) => D;
	toPayload: (draft: D) => Record<string, unknown>;
	Editor: React.ComponentType<{ value: D; onChange: (value: D) => void }>;
	onDone: () => void;
}) {
	const t = useTranslations(ns);
	const queryClient = useQueryClient();
	const [name, setName] = useState(model?.name ?? "");
	const [draft, setDraft] = useState<D>(() => toDraft(model));
	const [error, setError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);

	const save = async (e: React.FormEvent) => {
		e.preventDefault();
		if (name.trim().length < 2) return setError(t("nameError"));
		setSaving(true);
		setError(null);
		try {
			await api(model ? `${url}/${model.id}` : url, {
				method: model ? "PUT" : "POST",
				body: JSON.stringify({ ...(model ? {} : create), name, ...toPayload(draft) }),
			});
			await queryClient.invalidateQueries({ queryKey });
			toast.success(t("saved"));
			onDone();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("error"));
		} finally {
			setSaving(false);
		}
	};

	return (
		<form onSubmit={save} className="grid gap-3">
			<label className="grid gap-1 text-sm">
				<span className="font-medium">{t("name")}</span>
				<Input autoFocus value={name} maxLength={80} placeholder={t("namePlaceholder")} onChange={(e) => setName(e.target.value)} />
			</label>
			<Editor value={draft} onChange={setDraft} />
			{error && (
				<p role="alert" className={cn("text-destructive text-sm")}>
					{error}
				</p>
			)}
			<div className="flex justify-end gap-2">
				<Button type="button" variant="ghost" onClick={onDone}>
					{t("cancel")}
				</Button>
				<Button type="submit" disabled={saving}>
					{saving && <IconSpinner className="animate-spin" />} {t("save")}
				</Button>
			</div>
		</form>
	);
}
