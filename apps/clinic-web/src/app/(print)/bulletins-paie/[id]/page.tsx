import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { formatDate } from "@/lib/format";
import { monthLabel, type PrintedPayslip } from "@/lib/hr";
import { mad, madInWords } from "@/lib/payments";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";

const french = (date: string, opts: Intl.DateTimeFormatOptions) => formatDate(date, opts);
const day = (d: string) => formatDate(`${d}T12:00:00`, { day: "2-digit", month: "2-digit", year: "numeric" });
const load = async (id: string) => (/^[0-9a-f-]{36}$/i.test(id) ? apiGet<PrintedPayslip>(`/payroll/payslips/${id}`) : notFound());

export async function generateMetadata({ params }: PageProps<"/bulletins-paie/[id]">): Promise<Metadata> {
	const p = await load((await params).id);
	return { title: `Bulletin de paie ${p.name} ${monthLabel(p.year, p.month, french)}` };
}

const UNIT = { overtime: "h", absence: "j" } as Partial<Record<string, string>>;

/**
 * A payslip as handed out (print / save as PDF): the cabinet, the employee,
 * one table of items (gains on one side, deductions on the other), the
 * totals with the net to pay, and room for the signatures. In French, like
 * the cabinet's other papers. The payroll prints any; a member their own
 * once the month is validated (the API decides).
 */
export default async function PayslipPrintPage({ params }: PageProps<"/bulletins-paie/[id]">) {
	const state = await getClinicState();
	if (state.status !== "signed-in") redirect("/login");
	const p = await load((await params).id);
	const month = monthLabel(p.year, p.month, french);
	const number = (n: number) => mad(n).replace(" MAD", "");

	const rows: { label: string; quantity: string; gain: number | null; deduction: number | null }[] = [
		{ label: "Salaire de base", quantity: "", gain: p.baseSalary, deduction: null },
		...p.items.map((i) => ({
			label: i.label,
			quantity: i.quantity ? `${String(i.quantity).replace(".", ",")} ${UNIT[i.type] ?? ""}`.trim() : "",
			gain: i.type === "bonus" || i.type === "overtime" ? i.amount : null,
			deduction: i.type === "absence" || i.type === "advance" ? i.amount : null,
		})),
		{ label: "Cotisation CNSS / AMO", quantity: "", gain: null, deduction: p.cnss },
		{ label: "Impôt sur le revenu (IR)", quantity: "", gain: null, deduction: p.incomeTax },
	];
	const gains = p.baseSalary + p.bonuses + p.overtime;
	const deductions = p.absences + p.cnss + p.incomeTax + p.advances;
	const info: [string, string | null][] = [
		["Employé", p.name],
		["Poste", p.position],
		["CIN", p.cin],
		["N° CNSS", p.cnssNumber],
		["Date d’embauche", p.hireDate ? day(p.hireDate) : null],
		["Espace", p.space],
	];
	const { cabinet } = p;

	return (
		<div className="mx-auto max-w-3xl px-4 print:max-w-none print:px-0">
			<style>{"@page { size: A4; margin: 0; }"}</style>
			<article className="paper relative flex min-h-[297mm] flex-col overflow-hidden rounded-xl border bg-white p-10 text-xs text-zinc-900 shadow-sm print:rounded-none print:border-0 print:p-[12mm] print:shadow-none">
				<header className="flex items-start justify-between gap-8 border-b-2 border-zinc-900 pb-5">
					<div className="grid max-w-[55%] gap-0.5">
						<p className="text-base font-bold">{cabinet.legalName ?? cabinet.name}</p>
						{cabinet.legalName && cabinet.legalName !== cabinet.name && <p className="text-zinc-600">{cabinet.name}</p>}
						{(cabinet.address || cabinet.city) && <p className="text-zinc-600">{[cabinet.address, cabinet.city].filter(Boolean).join(", ")}</p>}
						{cabinet.phone && <p className="text-zinc-600">Tél. {cabinet.phone}</p>}
					</div>
					<div className="grid justify-items-end gap-0.5 text-end">
						<h1 className="text-lg font-bold tracking-wide uppercase">Bulletin de paie</h1>
						<p className="font-medium">Période : {month}</p>
						{p.paidOn && <p className="text-zinc-600">Payé le {day(p.paidOn)}</p>}
					</div>
				</header>

				<section className="mt-5 grid grid-cols-3 gap-x-6 gap-y-3 rounded-lg border p-4">
					{info.map(([label, value]) => (
						<div key={label} className="grid gap-0.5">
							<span className="text-[9px] tracking-wide text-zinc-500 uppercase">{label}</span>
							<span className="font-medium">{value || "—"}</span>
						</div>
					))}
				</section>

				<table className="mt-5 w-full border-collapse tabular-nums">
					<thead>
						<tr className="bg-zinc-100 text-[10px] tracking-wide text-zinc-600 uppercase">
							<th className="border px-3 py-2 text-start font-semibold">Rubrique</th>
							<th className="w-[14%] border px-3 py-2 text-end font-semibold">Quantité</th>
							<th className="w-[20%] border px-3 py-2 text-end font-semibold">Gains</th>
							<th className="w-[20%] border px-3 py-2 text-end font-semibold">Retenues</th>
						</tr>
					</thead>
					<tbody>
						{rows.map((r, i) => (
							<tr key={i}>
								<td className="border px-3 py-2">{r.label}</td>
								<td className="border px-3 py-2 text-end">{r.quantity}</td>
								<td className="border px-3 py-2 text-end">{r.gain !== null ? number(r.gain) : ""}</td>
								<td className="border px-3 py-2 text-end">{r.deduction !== null ? number(r.deduction) : ""}</td>
							</tr>
						))}
					</tbody>
					<tfoot>
						<tr className="font-semibold">
							<td className="border px-3 py-2" colSpan={2}>
								Totaux
							</td>
							<td className="border px-3 py-2 text-end">{number(gains)}</td>
							<td className="border px-3 py-2 text-end">{number(deductions)}</td>
						</tr>
					</tfoot>
				</table>

				<section className="ms-auto mt-5 grid w-[60%] gap-1.5">
					<div className="flex justify-between">
						<span className="text-zinc-600">Salaire brut</span>
						<span className="font-medium tabular-nums">{mad(p.gross)}</span>
					</div>
					<div className="flex justify-between">
						<span className="text-zinc-600">Retenues (CNSS, IR, avances)</span>
						<span className="font-medium tabular-nums">− {mad(p.cnss + p.incomeTax + p.advances)}</span>
					</div>
					<div className="bg-brand mt-1 flex items-baseline justify-between rounded-lg px-4 py-3 text-white">
						<span className="text-sm font-semibold tracking-wide uppercase">Net à payer</span>
						<span className="text-base font-bold tabular-nums">{mad(p.net)}</span>
					</div>
					{p.net > 0 && <p className="text-end text-[10px] text-zinc-500 first-letter:uppercase">{madInWords(p.net)}</p>}
				</section>

				{p.note && <p className="mt-4 text-zinc-600">{p.note}</p>}

				<footer className="mt-auto grid grid-cols-2 gap-10 pt-10">
					<div className="grid gap-12">
						<span className="text-[10px] tracking-wide text-zinc-500 uppercase">Signature de l’employé</span>
						<span className="border-t" />
					</div>
					<div className="grid gap-12">
						<span className="text-[10px] tracking-wide text-zinc-500 uppercase">Cachet du cabinet</span>
						<span className="border-t" />
					</div>
					<p className="col-span-2 text-center text-[9px] text-zinc-400">
						Édité le {formatDate(new Date())}
						{p.status === "draft" && " · Brouillon : la paie de ce mois n’est pas encore validée"}
					</p>
				</footer>
			</article>
		</div>
	);
}
