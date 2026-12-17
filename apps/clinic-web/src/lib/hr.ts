// Gestion des employés and Gestion de salaire (clinic-api src/hr). Amounts in centimes.

import type { MemberStatus, StaffRole } from "./team";

export type EmployeeProfile = {
	/** Their job as written on the payslip (Infirmière, Secrétaire médicale…). */
	jobTitle: string | null;
	cin: string | null;
	phone: string | null;
	address: string | null;
	/** "YYYY-MM-DD" */
	birthDate: string | null;
	hireDate: string | null;
	/** The space that pays them. */
	spaceId: string | null;
	salary: number | null;
	cnssNumber: string | null;
	/** The employee's CNSS / AMO share, in %. */
	cnssRate: number | null;
	/** Income tax withheld each month. */
	incomeTax: number | null;
};

export type Employee = {
	id: string;
	name: string;
	/** null: an employee without access to the app. */
	email: string | null;
	/** "employee": on the payroll, without access to the app. */
	role: "owner" | StaffRole | "employee";
	roleLabel: string;
	status: MemberStatus;
	active: boolean;
	createdAt: string;
	spaceIds: string[];
	/** null: no HR file yet (not on the payroll). */
	profile: EmployeeProfile | null;
};

/** GET /employees */
export type EmployeesData = {
	employees: Employee[];
	spaces: { id: string; name: string; city: string | null }[];
};

export const EMPTY_PROFILE: EmployeeProfile = {
	jobTitle: null,
	cin: null,
	phone: null,
	address: null,
	birthDate: null,
	hireDate: null,
	spaceId: null,
	salary: null,
	cnssNumber: null,
	cnssRate: null,
	incomeTax: null,
};

// Gestion de salaire

export const RUN_STATUSES = ["draft", "validated", "paid"] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

export const RUN_STATUS_TONE: Record<RunStatus, string> = {
	draft: "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300",
	validated: "bg-sky-50 text-sky-800 dark:bg-sky-500/10 dark:text-sky-300",
	paid: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
};

export const ITEM_TYPES = ["bonus", "overtime", "absence", "advance"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

/** Items added to the gross; the others are taken away (absences from the gross, advances from the net). */
export const ADDITIONS: readonly ItemType[] = ["bonus", "overtime"];
/** Items counted in hours or days. */
export const COUNTED: readonly ItemType[] = ["overtime", "absence"];

/** GET /payroll/runs: one row per month. */
export type PayRunRow = {
	id: string;
	year: number;
	month: number;
	status: RunStatus;
	validatedAt: string | null;
	paidOn: string | null;
	employees: number;
	gross: number;
	net: number;
	cnss: number;
	incomeTax: number;
};

export type PayslipItem = { id?: string; type: ItemType; label: string; quantity: number | null; amount: number };

export type Payslip = {
	id: string;
	userId: string;
	name: string;
	/** The HR file's job title, else the role. */
	position: string;
	space: string | null;
	cnssNumber: string | null;
	cin: string | null;
	hireDate: string | null;
	baseSalary: number;
	cnss: number;
	incomeTax: number;
	bonuses: number;
	overtime: number;
	absences: number;
	advances: number;
	gross: number;
	net: number;
	note: string | null;
	items: PayslipItem[];
};

/** GET /payroll/runs/:id */
export type PayRun = {
	id: string;
	year: number;
	month: number;
	status: RunStatus;
	validatedAt: string | null;
	validatedBy: string | null;
	paidOn: string | null;
	payslips: Payslip[];
	totals: {
		employees: number;
		gross: number;
		net: number;
		cnss: number;
		incomeTax: number;
		bonuses: number;
		overtime: number;
		absences: number;
		advances: number;
	};
	checks: { noSalary: number; noCnss: number; negativeNet: number; missing: number };
};

/** GET /payroll/payslips/:id: a payslip to print. */
export type PrintedPayslip = Payslip & {
	year: number;
	month: number;
	status: RunStatus;
	paidOn: string | null;
	cabinet: { name: string; legalName: string | null; address: string | null; city: string | null; phone: string | null };
};

/** GET /payroll/mine */
export type MyPayslips = {
	payslips: {
		id: string;
		year: number;
		month: number;
		status: RunStatus;
		paidOn: string | null;
		gross: number;
		net: number;
		cnss: number;
		incomeTax: number;
	}[];
	yearToDate: { year: number; gross: number; net: number; cnss: number; incomeTax: number };
};

/** Gross and net as the API counts them (preview while editing). */
export function payslipTotals(p: { baseSalary: number; cnss: number; incomeTax: number; items: { type: ItemType; amount: number }[] }) {
	const sum = (type: ItemType) => p.items.filter((i) => i.type === type).reduce((s, i) => s + (i.amount || 0), 0);
	const gross = Math.max(0, p.baseSalary + sum("bonus") + sum("overtime") - sum("absence"));
	return { gross, net: gross - p.cnss - p.incomeTax - sum("advance") };
}

/** A month to format ("novembre 2026"): its first day at noon, UTC. */
export const monthDate = (year: number, month: number) => `${year}-${String(month).padStart(2, "0")}-01T12:00:00Z`;

/** "Novembre 2026" in the app's language. */
export const monthLabel = (year: number, month: number, format: (date: string, opts: Intl.DateTimeFormatOptions) => string) => {
	const label = format(monthDate(year, month), { day: undefined, month: "long", year: "numeric", timeZone: "UTC" });
	return label.charAt(0).toUpperCase() + label.slice(1);
};
