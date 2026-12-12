"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { IconCheck, IconClose, IconLock, IconReset, IconSpinner } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api-client";
import { OWNER_ONLY, PERMISSION_GROUPS, type Permission, ROLE_PERMISSIONS } from "@/lib/permissions";
import type { Member, StaffRole } from "@/lib/team";
import { cn } from "@/lib/utils";

/** Équipe › a member › Permissions: what their role gives, and the owner's own choices. */
export function PermissionsDialog({ member, onOpenChange }: { member: Member | null; onOpenChange: (open: boolean) => void }) {
	return (
		<Dialog open={member !== null} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-3xl">
				{/* Remounted per member: the switches start from what is saved. */}
				{member && member.role !== "owner" && (
					<PermissionsForm key={member.id} member={member} role={member.role} onDone={() => onOpenChange(false)} />
				)}
			</DialogContent>
		</Dialog>
	);
}

function PermissionsForm({ member, role, onDone }: { member: Member; role: StaffRole; onDone: () => void }) {
	const router = useRouter();
	const t = useTranslations("team.permissions");
	const common = useTranslations("common");
	const byRole = (p: Permission) => ROLE_PERMISSIONS[role].includes(p);
	const [choices, setChoices] = useState<Partial<Record<Permission, boolean>>>(() =>
		Object.fromEntries(member.customPermissions.map((p) => [p, member.permissions[p]])),
	);
	const [saving, setSaving] = useState(false);
	const changes = Object.keys(choices).length;
	const dirty =
		changes !== member.customPermissions.length || member.customPermissions.some((p) => choices[p] !== member.permissions[p]);

	const set = (p: Permission, value: boolean | undefined) =>
		setChoices((current) => {
			const next = { ...current };
			if (value === undefined || value === byRole(p)) delete next[p];
			else next[p] = value;
			return next;
		});

	const save = async () => {
		setSaving(true);
		try {
			await api(`/team/${member.id}`, {
				method: "PUT",
				body: JSON.stringify({ name: member.name, role, spaceIds: member.spaceIds, permissions: choices }),
			});
			toast.success(t("saved", { name: member.name }));
			onDone();
			router.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : t("saveError"));
		} finally {
			setSaving(false);
		}
	};

	return (
		<div className="grid gap-4">
			<DialogHeader>
				<DialogTitle>{t("dialogTitle", { name: member.name })}</DialogTitle>
				<DialogDescription>{t("hint", { role: common(`roles.${role}`) })}</DialogDescription>
			</DialogHeader>

			{/* Two columns: what the role gives, and what this person has (the switch). */}
			<div className="overflow-hidden rounded-lg border">
			<div className="bg-muted/40 text-muted-foreground grid grid-cols-[minmax(0,1fr)_7rem_7rem] items-center gap-3 border-b px-3 py-2 text-[11px] font-medium tracking-wide uppercase">
				<span>{t("columns.permission")}</span>
				<span className="text-center">{t("columns.role", { role: common(`roles.${role}`) })}</span>
				<span className="text-end">{t("columns.member")}</span>
			</div>
			{PERMISSION_GROUPS.map((group) => (
			<div key={group.key}>
			<p className="bg-muted/20 text-muted-foreground border-b px-3 py-1.5 text-xs font-medium">{t(`groups.${group.key}`)}</p>
			<ul className="divide-y border-b last:border-b-0">
				{group.items.map((p) => {
					const value = choices[p] ?? byRole(p);
					const changed = choices[p] !== undefined;
					const id = `permission-${p}`;
					return (
						<li
							key={p}
							className={cn("grid grid-cols-[minmax(0,1fr)_5.5rem_4.5rem] items-start gap-3 px-3 py-2.5", changed && "bg-brand/5")}
						>
							<div className="grid min-w-0 flex-1 gap-0.5">
								<label htmlFor={id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
									{t(`items.${p}.label`)}
									{changed && (
										<span className="bg-brand/10 text-brand rounded-full px-1.5 py-px text-[11px] font-medium">
											{value ? t("granted") : t("denied")}
										</span>
									)}
								</label>
								<p className="text-muted-foreground text-xs leading-snug">{t(`items.${p}.hint`)}</p>
								{changed && (
									<button
										type="button"
										onClick={() => set(p, undefined)}
										className="text-muted-foreground hover:text-foreground flex w-fit items-center gap-1 text-xs"
									>
										<IconReset className="size-3" />
										{t("reset", { value: byRole(p) ? t("yes") : t("no") })}
									</button>
								)}
							</div>
							<span
								className={cn(
									"mt-0.5 flex items-center justify-center gap-1 text-xs",
									byRole(p) ? "text-foreground" : "text-muted-foreground",
								)}
							>
								{byRole(p) ? (
									<IconCheck className="size-3.5 text-emerald-600" />
								) : (
									<IconClose className="size-3.5" />
								)}
								{byRole(p) ? t("included") : t("notIncluded")}
							</span>
							<Switch
								id={id}
								checked={value}
								onCheckedChange={(on) => set(p, on)}
								aria-label={t(`items.${p}.label`)}
								className="mt-0.5 justify-self-end"
							/>
						</li>
					);
				})}
			</ul>
			</div>
			))}
			</div>
			<p className="text-muted-foreground -mt-2 text-xs leading-snug">{t("canRemove", { role: common(`roles.${role}`) })}</p>

			<p className="text-muted-foreground flex items-start gap-1.5 text-xs leading-snug">
				<IconLock className="mt-0.5 size-3 shrink-0" />
				{t("ownerOnly", { list: OWNER_ONLY.map((k) => t(`ownerOnlyItems.${k}`)).join(", ") })}
			</p>

			<DialogFooter className="items-center sm:justify-between">
				{changes > 0 ? (
					<button
						type="button"
						onClick={() => setChoices({})}
						className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs"
					>
						<IconReset className="size-3" /> {t("resetAll")}
					</button>
				) : (
					<span className="text-muted-foreground text-xs">{t("asRole")}</span>
				)}
				<div className="flex gap-2">
					<Button type="button" variant="outline" onClick={onDone}>
						{t("cancel")}
					</Button>
					<Button type="button" disabled={saving || !dirty} onClick={save}>
						{saving && <IconSpinner className="animate-spin" />} {t("save")}
					</Button>
				</div>
			</DialogFooter>
		</div>
	);
}
