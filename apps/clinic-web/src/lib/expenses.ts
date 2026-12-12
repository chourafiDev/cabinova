// Charges du cabinet (clinic-api src/expenses). Amounts in centimes.

export type ExpenseType = {
	id: string;
	name: string;
	/** Its usual amount, offered when a charge of this type is entered. */
	defaultAmount: number | null;
};

/** Paramètres de la page Types: with how many charges use each. */
export type ExpenseTypeRow = ExpenseType & { createdAt: string; expenses: number; recurring: number };

export type Expense = {
	id: string;
	payee: string;
	amount: number;
	paidOn: string;
	note: string | null;
	createdAt: string;
	/** Recorded for a recurring charge. */
	recurring: boolean;
	type: { id: string; name: string };
	space: { id: string; name: string };
	createdBy: string | null;
};

export type ExpensesPage = {
	data: Expense[];
	page: number;
	pageCount: number;
	totals: { amount: number; count: number; top: { name: string; amount: number } | null };
	types: ExpenseType[];
};

export type RecurringExpense = {
	id: string;
	payee: string;
	amount: number;
	day: number;
	/** "YYYY-MM". */
	startMonth: string;
	note: string | null;
	active: boolean;
	type: { id: string; name: string };
	space: { id: string; name: string };
	/** The next due day not recorded (null when stopped). */
	nextDue: string | null;
	/** Past months still to record. */
	pending: number;
};

/** One month of a recurring charge still to record. */
export type DueExpense = {
	recurringId: string;
	month: string;
	dueOn: string;
	type: string;
	payee: string;
	amount: number;
	space: { id: string; name: string };
	late: boolean;
};

/** Statistiques › Résultat. */
export type ResultMonth = { month: string; received: number; expenses: number; result: number };
export type PeriodResult = {
	period: { from: string; to: string };
	months: ResultMonth[];
	total: { received: number; expenses: number; result: number; margin: number | null };
	current: (ResultMonth & { change: number | null }) | null;
};
