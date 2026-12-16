"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { IconContact, IconEdit, IconMoney, IconSearch, IconUserAdd, IconUsers, IconWarning } from "@/components/icons";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fold, initials } from "@/lib/format";
import type { Employee, EmployeesData } from "@/lib/hr";
import type { Member, MemberLink } from "@/lib/team";
import { useFormat } from "@/lib/use-format";
import { cn } from "@/lib/utils";
import { KpiCard } from "../../_components/kpi-card";
import { LinkDialog } from "../../staff/_components/link-dialog";
import { EmployeeSheet } from "./employee-sheet";

const STATUS_TONE: Record<Employee["status"], string> = {
	active: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
	invited: "bg-sky-50 text-sky-800 dark:bg-sky-500/10 dark:text-sky-300",
	expired: "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300",
	disabled: "bg-muted text-muted-foreground",
};
const ALL = "all";

export type Opened = { employee: Employee | null; mode: "view" | "edit" } | null;

/**
 * Gestion des employés: the team with their HR files — search, space and
 * role filters, active / deactivated — and the file to see, complete or
 * change. Adding an employee invites them to the team (Équipe right).
 */
export function EmployeesManager({ data, canManageTeam }: { data: EmployeesData; canManageTeam: boolean }) {
	const t = useTranslations("hr.employees");
	const fmt = useFormat();
	const [q, setQ] = useState("");
	const [space, setSpace] = useState(ALL);
	const [role, setRole] = useState(ALL);
	const [tab, setTab] = useState<"active" | "disabled">("active");
	const [opened, setOpened] = useState<Opened>(null);
	const [link, setLink] = useState<{ member: Member; link: MemberLink } | null>(null);

	const spaceName = useMemo(() => new Map(data.spaces.map((s) => [s.id, s.name])), [data.spaces]);
	const active = data.employees.filter((e) => e.active);
	const disabled = data.employees.filter((e) => !e.active);
	const roles = [...new Map(data.employees.map((e) => [e.role, e.roleLabel])).entries()];
	const onPayroll = active.filter((e) => e.profile);
	const payroll = onPayroll.reduce((s, e) => s + (e.profile?.salary ?? 0), 0);
	const missing = active.length - onPayroll.length;

	const rows = (tab === "active" ? active : disabled).filter((e) => {
		if (space !== ALL && e.profile?.spaceId !== space && !e.spaceIds.includes(space)) return false;
		if (role !== ALL && e.role !== role) return false;
		if (!q.trim()) return true;
		const hay = fold([e.name, e.email, e.profile?.phone, e.profile?.cin, e.profile?.jobTitle, e.roleLabel].filter(Boolean).join(" "));
		return fold(q)
			.split(/\s+/)
			.filter(Boolean)
			.every((w) => hay.includes(w));
	});

	/** Where they work: the paying space first. */
	const spacesOf = (e: Employee) => {
		const ids = e.profile?.spaceId ? [e.profile.spaceId, ...e.spaceIds.filter((id) => id !== e.profile?.spaceId)] : e.spaceIds;
		return ids.map((id) => spaceName.get(id)).filter(Boolean).join(", ");
	};

	return (
		<div className="grid gap-4">
			<header className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex items-center gap-3">
					<span className="bg-brand flex size-9 items-center justify-center rounded-full text-white">
						<IconContact className="size-4" />
					</span>
					<div>
						<h1 className="text-lg leading-tight font-semibold">{t("title")}</h1>
						<p className="text-muted-foreground text-sm">{t("count", { count: active.length })}</p>
					</div>
				</div>
				{data.canInvite && (
					<Button variant="highlight" onClick={() => setOpened({ employee: null, mode: "edit" })}>
						<IconUserAdd /> {t("add")}
					</Button>
				)}
			</header>

			<div className="grid gap-3 sm:grid-cols-3">
				<KpiCard
					icon={IconUsers}
					title={t("kpi.employees")}
					value={active.length}
					period={t("kpi.onPayroll", { count: onPayroll.length })}
					hint={t("kpi.employeesHint")}
				/>
				<KpiCard icon={IconMoney} title={t("kpi.payroll")} value={fmt.mad(payroll)} period={t("kpi.perMonth")} hint={t("kpi.payrollHint")} />
				<KpiCard
					icon={IconWarning}
					tone={missing > 0 ? 4 : undefined}
					title={t("kpi.missing")}
					value={missing}
					period={missing > 0 ? t("kpi.missingSome") : t("kpi.missingNone")}
					hint={t("kpi.missingHint")}
				/>
			</div>

			<div className="flex flex-wrap items-center gap-2">
				<Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
					<TabsList>
						<TabsTrigger value="active" className="gap-1.5 px-3">
							{t("tabs.active")} <span className="text-muted-foreground text-xs tabular-nums">{active.length}</span>
						</TabsTrigger>
						<TabsTrigger value="disabled" className="gap-1.5 px-3">
							{t("tabs.disabled")} <span className="text-muted-foreground text-xs tabular-nums">{disabled.length}</span>
						</TabsTrigger>
					</TabsList>
				</Tabs>
				<div className="relative w-full sm:w-72">
					<IconSearch className="text-muted-foreground pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2" />
					<Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="bg-card ps-8" />
				</div>
				{data.spaces.length > 1 && (
					<Select value={space} onValueChange={setSpace}>
						<SelectTrigger className="bg-card w-auto min-w-40" aria-label={t("col.space")}>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ALL}>{t("filters.allSpaces")}</SelectItem>
							{data.spaces.map((s) => (
								<SelectItem key={s.id} value={s.id}>
									{s.name}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				)}
				{roles.length > 1 && (
					<Select value={role} onValueChange={setRole}>
						<SelectTrigger className="bg-card w-auto min-w-40" aria-label={t("form.role")}>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ALL}>{t("filters.allRoles")}</SelectItem>
							{roles.map(([value, label]) => (
								<SelectItem key={value} value={value}>
									{label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				)}
			</div>

			<section className={FRAME}>
				<div className={FRAME_HEADER}>
					<h2 className="text-sm font-medium">{t(`tabs.${tab}`)}</h2>
					<span className="text-muted-foreground text-xs tabular-nums">{rows.length}</span>
				</div>
				<div className={SHEET}>
					{rows.length === 0 ? (
						<div className="grid justify-items-center gap-1 px-4 py-12 text-center">
							<p className="text-sm font-medium">{t("empty")}</p>
							<p className="text-muted-foreground text-sm">{t("emptyHint")}</p>
						</div>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead className="ps-4">{t("col.employee")}</TableHead>
									<TableHead className="hidden lg:table-cell">{t("col.phone")}</TableHead>
									<TableHead>{t("col.position")}</TableHead>
									<TableHead className="hidden xl:table-cell">{t("col.hireDate")}</TableHead>
									{data.spaces.length > 1 && <TableHead className="hidden 2xl:table-cell">{t("col.space")}</TableHead>}
									<TableHead className="hidden text-end md:table-cell">{t("col.salary")}</TableHead>
									<TableHead className="hidden sm:table-cell">{t("col.status")}</TableHead>
									<TableHead className="w-12 pe-3">
										<span className="sr-only">{t("col.actions")}</span>
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{rows.map((e) => (
									<TableRow key={e.id}>
										<TableCell className="ps-4">
											<button
												type="button"
												onClick={() => setOpened({ employee: e, mode: "view" })}
												className="group flex items-center gap-3 text-start"
												aria-label={t("view", { name: e.name })}
											>
												<Avatar className="size-8 rounded-full">
													<AvatarFallback className="bg-brand/10 text-brand rounded-full text-[11px] font-medium">
														{initials(e.name)}
													</AvatarFallback>
												</Avatar>
												<span className="grid min-w-0">
													<span className="font-medium group-hover:underline">{e.name}</span>
													<span className="text-muted-foreground max-w-56 truncate text-xs">{e.email}</span>
												</span>
											</button>
										</TableCell>
										<TableCell className="hidden text-sm tabular-nums lg:table-cell" dir="ltr">
											{e.profile?.phone ?? <span className="text-muted-foreground">—</span>}
										</TableCell>
										<TableCell>
											<span className="grid">
												<span className="text-sm">{e.profile?.jobTitle ?? e.roleLabel}</span>
												{e.profile?.jobTitle && <span className="text-muted-foreground text-xs">{e.roleLabel}</span>}
											</span>
										</TableCell>
										<TableCell className="hidden text-sm tabular-nums xl:table-cell">
											{e.profile?.hireDate ? (
												fmt.date(`${e.profile.hireDate}T12:00:00`, { day: "2-digit", month: "2-digit", year: "numeric" })
											) : (
												<span className="text-muted-foreground">—</span>
											)}
										</TableCell>
										{data.spaces.length > 1 && (
											<TableCell className="text-muted-foreground hidden max-w-48 truncate text-sm 2xl:table-cell">
												{spacesOf(e) || "—"}
											</TableCell>
										)}
										<TableCell className="hidden text-end text-sm whitespace-nowrap tabular-nums md:table-cell">
											{e.profile ? (
												e.profile.salary !== null ? (
													fmt.mad(e.profile.salary)
												) : (
													<span className="text-muted-foreground">—</span>
												)
											) : (
												<span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
													{t("noFile")}
												</span>
											)}
										</TableCell>
										<TableCell className="hidden sm:table-cell">
											<span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", STATUS_TONE[e.status])}>
												{t(`status.${e.status}`)}
											</span>
										</TableCell>
										<TableCell className="pe-3 text-end">
											<Button
												type="button"
												variant="ghost"
												size="icon"
												className="size-8"
												aria-label={t("edit", { name: e.name })}
												title={t("edit", { name: e.name })}
												onClick={() => setOpened({ employee: e, mode: "edit" })}
											>
												<IconEdit />
											</Button>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					)}
				</div>
			</section>

			<EmployeeSheet
				opened={opened}
				data={data}
				canManageTeam={canManageTeam}
				onChange={setOpened}
				onInvited={(member, l) => setLink({ member, link: l })}
			/>
			<LinkDialog value={link} onOpenChange={(o) => !o && setLink(null)} />
		</div>
	);
}
