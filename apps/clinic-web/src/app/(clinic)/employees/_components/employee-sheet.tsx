"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { DatePicker } from "@/components/date-picker";
import { FRAME, FRAME_HEADER, SHEET } from "@/components/panel";
import { IconEdit, IconExternal, IconSpinner, IconWarning } from "@/components/icons";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SHEET_AT_END, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { api } from "@/lib/api-client";
import { initials } from "@/lib/format";
import { EMPTY_PROFILE, type Employee, type EmployeeProfile, type EmployeesData } from "@/lib/hr";
import { parseMad, toInput } from "@/lib/payments";
import type { Member, MemberLink, StaffRole } from "@/lib/team";
import { useFormat } from "@/lib/use-format";
import { MoneyInput } from "../../expenses/_components/charge-fields";
import type { Opened } from "./employees-manager";

/** A side panel: an employee's file to read, or the form to add one or change it. */
export function EmployeeSheet({
	opened,
	data,
	canManageTeam,
	onChange,
	onInvited,
}: {
	opened: Opened;
	data: EmployeesData;
	canManageTeam: boolean;
	onChange: (opened: Opened) => void;
	onInvited: (member: Member, link: MemberLink) => void;
}) {
	return (
		<Sheet open={opened !== null} onOpenChange={(o) => !o && onChange(null)}>
			<SheetContent className={`w-full gap-0 data-[side=right]:sm:max-w-xl ${SHEET_AT_END}`}>
				{opened?.mode === "view" && opened.employee && (
					<EmployeeDetail
						employee={opened.employee}
						data={data}
						canManageTeam={canManageTeam}
						onEdit={() => onChange({ employee: opened.employee, mode: "edit" })}
					/>
				)}
				{/* Remounted per employee: the fields start from their saved file. */}
				{opened?.mode === "edit" && (
					<EmployeeForm
						key={opened.employee?.id ?? "new"}
						employee={opened.employee}
						data={data}
						onDone={() => onChange(null)}
						onInvited={onInvited}
					/>
				)}
			</SheetContent>
		</Sheet>
	);
}

function EmployeeDetail({
	employee: e,
	data,
	canManageTeam,
	onEdit,
}: {
	employee: Employee;
	data: EmployeesData;
	canManageTeam: boolean;
	onEdit: () => void;
}) {
	const t = useTranslations("hr.employees");
	const fmt = useFormat();
	const p = e.profile;
	const day = (d: string | null) => (d ? fmt.date(`${d}T12:00:00`) : null);
	const money = (v: number | null | undefined) => (v === null || v === undefined ? null : fmt.mad(v));
	const spaceName = (id: string | null) => data.spaces.find((s) => s.id === id)?.name ?? null;

	const sections: { title: string; items: [string, React.ReactNode][] }[] = [
		{
			title: t("detail.account"),
			items: [
				[t("detail.email"), e.email],
				[t("detail.role"), e.roleLabel],
				[t("detail.spaces"), e.spaceIds.map(spaceName).filter(Boolean).join(", ") || null],
			],
		},
	];
	if (p) {
		sections.push(
			{
				title: t("detail.identity"),
				items: [
					[t("form.cin"), p.cin],
					[t("form.phone"), p.phone ? <span dir="ltr">{p.phone}</span> : null],
					[t("form.birthDate"), day(p.birthDate)],
					[t("form.address"), p.address],
				],
			},
			{
				title: t("detail.contract"),
				items: [
					[t("form.jobTitle"), p.jobTitle],
					[t("form.hireDate"), day(p.hireDate)],
					[t("form.space"), spaceName(p.spaceId)],
				],
			},
			{
				title: t("detail.pay"),
				items: [
					[t("form.salary"), money(p.salary)],
					[t("form.cnssNumber"), p.cnssNumber],
					[t("form.cnssRate"), p.cnssRate === null ? null : `${fmt.number(p.cnssRate)} %`],
					[t("form.incomeTax"), money(p.incomeTax)],
				],
			},
		);
	}

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<SheetHeader className="border-b">
				<div className="flex items-center gap-3">
					<Avatar className="size-11 rounded-full">
						<AvatarFallback className="bg-brand rounded-full font-medium text-white">{initials(e.name)}</AvatarFallback>
					</Avatar>
					<div className="grid min-w-0">
						<SheetTitle className="truncate">{e.name}</SheetTitle>
						<SheetDescription>{p?.jobTitle ?? e.roleLabel}</SheetDescription>
					</div>
				</div>
			</SheetHeader>
			<div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-3">
				{!p && (
					<p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
						<IconWarning className="mt-0.5 size-4 shrink-0" /> {t("detail.noFile")}
					</p>
				)}
				{sections.map((s) => (
					<section key={s.title} className={FRAME}>
						<h3 className={`${FRAME_HEADER} text-sm font-medium`}>{s.title}</h3>
						<dl className={`${SHEET} grid grid-cols-2 gap-x-4 gap-y-3 p-3.5`}>
							{s.items.map(([label, value], i) => (
								<div key={label} className={i === s.items.length - 1 && s.items.length % 2 === 1 ? "col-span-2 grid" : "grid"}>
									<dt className="text-muted-foreground text-xs">{label}</dt>
									<dd className="text-sm">{value ?? <span className="text-muted-foreground">—</span>}</dd>
								</div>
							))}
						</dl>
					</section>
				))}
			</div>
			<SheetFooter>
				{canManageTeam && (
					<Button asChild variant="outline">
						<Link href="/staff">
							<IconExternal /> {t("detail.manageAccount")}
						</Link>
					</Button>
				)}
				<Button onClick={onEdit}>
					<IconEdit /> {p ? t("detail.edit") : t("detail.complete")}
				</Button>
			</SheetFooter>
		</div>
	);
}

type Draft = {
	name: string;
	email: string;
	role: StaffRole;
	spaceIds: string[];
	jobTitle: string;
	cin: string;
	phone: string;
	address: string;
	birthDate: string;
	hireDate: string;
	spaceId: string;
	salary: string;
	cnssNumber: string;
	cnssRate: string;
	incomeTax: string;
};
type Errors = Partial<Record<keyof Draft | "form", string>>;

const NONE = "none";
const text = (v: string | null) => v ?? "";
const money = (v: number | null) => (v === null ? "" : toInput(v));

function draftOf(e: Employee | null, data: EmployeesData): Draft {
	const p: EmployeeProfile = e?.profile ?? EMPTY_PROFILE;
	// One space: it goes without saying.
	const only = data.spaces.length === 1 ? data.spaces[0].id : null;
	return {
		name: e?.name ?? "",
		email: e?.email ?? "",
		role: "secretary",
		spaceIds: only ? [only] : [],
		jobTitle: text(p.jobTitle),
		cin: text(p.cin),
		phone: text(p.phone),
		address: text(p.address),
		birthDate: text(p.birthDate),
		hireDate: text(p.hireDate),
		spaceId: p.spaceId ?? (e ? "" : (only ?? "")),
		salary: money(p.salary),
		cnssNumber: text(p.cnssNumber),
		cnssRate: p.cnssRate === null ? "" : String(p.cnssRate).replace(".", ","),
		incomeTax: money(p.incomeTax),
	};
}

/** "4,48" → 4.48; "" → null; undefined when it isn't a number. */
const parseRate = (v: string) => {
	const clean = v.trim().replace(",", ".");
	if (!clean) return null;
	return /^\d+(\.\d{1,2})?$/.test(clean) ? Number(clean) : undefined;
};

function EmployeeForm({
	employee,
	data,
	onDone,
	onInvited,
}: {
	employee: Employee | null;
	data: EmployeesData;
	onDone: () => void;
	onInvited: (member: Member, link: MemberLink) => void;
}) {
	const t = useTranslations("hr.employees.form");
	const router = useRouter();
	const [draft, setDraft] = useState(() => draftOf(employee, data));
	const [errors, setErrors] = useState<Errors>({});
	const [saving, setSaving] = useState(false);
	const isNew = employee === null;
	const set = (changes: Partial<Draft>) => {
		setDraft((d) => ({ ...d, ...changes }));
		setErrors((e) => {
			const next = { ...e, form: undefined };
			for (const k of Object.keys(changes)) delete next[k as keyof Draft];
			return next;
		});
	};

	const save = async (ev: React.FormEvent) => {
		ev.preventDefault();
		const found: Errors = {};
		const amount = (key: "salary" | "incomeTax") => {
			if (!draft[key].trim()) return null;
			const v = parseMad(draft[key]);
			if (v === null) found[key] = t("errors.amount");
			return v;
		};
		const salary = amount("salary");
		const incomeTax = amount("incomeTax");
		const cnssRate = parseRate(draft.cnssRate);
		if (cnssRate === undefined || (cnssRate !== null && cnssRate > 100)) found.cnssRate = t("errors.rate");
		if (draft.birthDate && draft.hireDate && draft.hireDate <= draft.birthDate) found.hireDate = t("errors.dates");
		if (isNew) {
			if (draft.name.trim().length < 2) found.name = t("errors.name");
			if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) found.email = t("errors.email");
			if (draft.spaceIds.length === 0) found.spaceIds = t("errors.spaces");
		}
		if (Object.keys(found).length > 0) return setErrors(found);

		const profile = {
			jobTitle: draft.jobTitle,
			cin: draft.cin,
			phone: draft.phone,
			address: draft.address,
			birthDate: draft.birthDate,
			hireDate: draft.hireDate,
			spaceId: draft.spaceId || null,
			salary,
			cnssNumber: draft.cnssNumber,
			cnssRate: cnssRate ?? null,
			incomeTax,
		};
		setSaving(true);
		try {
			if (isNew) {
				const r = await api<{ member: Employee; link: MemberLink }>("/employees", {
					method: "POST",
					body: JSON.stringify({
						account: { name: draft.name, email: draft.email, role: draft.role, spaceIds: draft.spaceIds },
						profile,
					}),
				});
				toast.success(t("added", { name: r.member.name }));
				onInvited(r.member as unknown as Member, r.link);
			} else {
				await api(`/employees/${employee.id}`, { method: "PUT", body: JSON.stringify(profile) });
				toast.success(t("saved", { name: employee.name }));
			}
			onDone();
			router.refresh();
		} catch (err) {
			setErrors({ form: err instanceof Error ? err.message : String(err) });
		} finally {
			setSaving(false);
		}
	};

	const field = (key: keyof Draft, label: string, input: React.ReactNode, hint?: string, wide?: boolean) => (
		<Field data-invalid={!!errors[key]} className={wide ? "sm:col-span-2" : undefined}>
			<FieldLabel htmlFor={`employee-${key}`}>{label}</FieldLabel>
			{input}
			{hint && !errors[key] && <FieldDescription>{hint}</FieldDescription>}
			<FieldError>{errors[key]}</FieldError>
		</Field>
	);
	const textInput = (key: keyof Draft, opts: { maxLength: number; placeholder?: string; dir?: "ltr"; inputMode?: "tel" }) => (
		<Input
			id={`employee-${key}`}
			value={draft[key] as string}
			onChange={(e) => set({ [key]: e.target.value })}
			aria-invalid={!!errors[key]}
			{...opts}
		/>
	);

	return (
		<form onSubmit={save} noValidate className="flex min-h-0 flex-1 flex-col">
			<SheetHeader className="border-b">
				<SheetTitle>{isNew ? t("addTitle") : t("editTitle", { name: employee.name })}</SheetTitle>
				<SheetDescription>{isNew ? t("addHint") : t("editHint")}</SheetDescription>
			</SheetHeader>

			<div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-3">
				{isNew && (
					<Section title={t("sections.account")}>
						{field("name", t("name"), textInput("name", { maxLength: 120 }), undefined, true)}
						{field("email", t("email"), textInput("email", { maxLength: 200, dir: "ltr" }), t("emailHint"), true)}
						{field(
							"role",
							t("role"),
							<Select value={draft.role} onValueChange={(role) => set({ role: role as StaffRole })}>
								<SelectTrigger id="employee-role" className="w-full">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{(["secretary", "doctor"] as const).map((r) => (
										<SelectItem key={r} value={r}>
											{t(`roles.${r}`)}
										</SelectItem>
									))}
								</SelectContent>
							</Select>,
							t("roleHint"),
							true,
						)}
						{data.spaces.length > 1 && (
							<Field data-invalid={!!errors.spaceIds} className="sm:col-span-2">
								<FieldLabel>{t("spaces")}</FieldLabel>
								<div className="grid gap-2 sm:grid-cols-2">
									{data.spaces.map((s) => (
										<label key={s.id} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
											<Checkbox
												checked={draft.spaceIds.includes(s.id)}
												onCheckedChange={(on) =>
													set({ spaceIds: on ? [...draft.spaceIds, s.id] : draft.spaceIds.filter((id) => id !== s.id) })
												}
											/>
											{s.name}
										</label>
									))}
								</div>
								<FieldError>{errors.spaceIds}</FieldError>
							</Field>
						)}
					</Section>
				)}

				<Section title={t("sections.identity")}>
					{field("cin", t("cin"), textInput("cin", { maxLength: 20, dir: "ltr" }))}
					{field("phone", t("phone"), textInput("phone", { maxLength: 30, dir: "ltr", inputMode: "tel" }))}
					{field(
						"birthDate",
						t("birthDate"),
						<DatePicker id="employee-birthDate" value={draft.birthDate} onChange={(birthDate) => set({ birthDate })} years clearable />,
					)}
					{field("address", t("address"), textInput("address", { maxLength: 300 }), undefined, true)}
				</Section>

				<Section title={t("sections.contract")}>
					{field(
						"jobTitle",
						t("jobTitle"),
						textInput("jobTitle", { maxLength: 80, placeholder: t("jobTitlePlaceholder") }),
						t("jobTitleHint"),
						true,
					)}
					{field(
						"hireDate",
						t("hireDate"),
						<DatePicker
							id="employee-hireDate"
							value={draft.hireDate}
							onChange={(hireDate) => set({ hireDate })}
							years
							clearable
							invalid={!!errors.hireDate}
						/>,
					)}
					{data.spaces.length > 1 &&
						field(
							"spaceId",
							t("space"),
							<Select value={draft.spaceId || NONE} onValueChange={(v) => set({ spaceId: v === NONE ? "" : v })}>
								<SelectTrigger id="employee-spaceId" className="w-full">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value={NONE}>{t("noSpace")}</SelectItem>
									{data.spaces.map((s) => (
										<SelectItem key={s.id} value={s.id}>
											{s.name}
										</SelectItem>
									))}
								</SelectContent>
							</Select>,
							t("spaceHint"),
						)}
				</Section>

				<Section title={t("sections.pay")}>
					{field(
						"salary",
						t("salary"),
						<MoneyInput id="employee-salary" value={draft.salary} onChange={(salary) => set({ salary })} invalid={!!errors.salary} />,
						undefined,
						true,
					)}
					{field("cnssNumber", t("cnssNumber"), textInput("cnssNumber", { maxLength: 30, dir: "ltr" }))}
					{field(
						"cnssRate",
						t("cnssRate"),
						<div className="relative">
							<Input
								id="employee-cnssRate"
								inputMode="decimal"
								value={draft.cnssRate}
								placeholder="4,48"
								onChange={(e) => set({ cnssRate: e.target.value })}
								aria-invalid={!!errors.cnssRate}
								className="pe-8 text-end tabular-nums"
							/>
							<span className="text-muted-foreground pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-xs">%</span>
						</div>,
						t("cnssRateHint"),
					)}
					{field(
						"incomeTax",
						t("incomeTax"),
						<MoneyInput id="employee-incomeTax" value={draft.incomeTax} onChange={(incomeTax) => set({ incomeTax })} invalid={!!errors.incomeTax} />,
						undefined,
						true,
					)}
				</Section>

				{errors.form && (
					<p role="alert" className="text-destructive text-sm">
						{errors.form}
					</p>
				)}
			</div>

			<SheetFooter>
				<Button type="button" variant="outline" onClick={onDone}>
					{t("cancel")}
				</Button>
				<Button type="submit" disabled={saving}>
					{saving && <IconSpinner className="animate-spin" />} {isNew ? t("submitAdd") : t("submitSave")}
				</Button>
			</SheetFooter>
		</form>
	);
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<section className={FRAME}>
			<h3 className={`${FRAME_HEADER} text-sm font-medium`}>{title}</h3>
			<div className={`${SHEET} grid gap-4 p-4 sm:grid-cols-2`}>{children}</div>
		</section>
	);
}
