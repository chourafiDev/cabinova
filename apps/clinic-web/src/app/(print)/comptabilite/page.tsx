import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { type Accounting, accountingFilters, presetPeriod } from "@/lib/accounting";
import { formatDate } from "@/lib/format";
import { formatFileNumber } from "@/lib/patients";
import { mad } from "@/lib/payments";
import { can } from "@/lib/permissions";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import { spaceLabel } from "@/lib/spaces";

const COVERAGE_LABELS = {
	none: "Aucune",
	cnss: "CNSS (AMO)",
	cnops: "CNOPS",
	amo_tadamon: "AMO Tadamon",
	far: "FAR",
	private: "Assurance privée",
} as const;

const short = (day: string) => formatDate(`${day}T12:00:00`, { day: "2-digit", month: "2-digit", year: "numeric" });

export async function generateMetadata({ searchParams }: PageProps<"/comptabilite">): Promise<Metadata> {
	const { range, preset } = accountingFilters(await searchParams);
	const { from, to } = range ?? presetPeriod(preset);
	return { title: `Comptabilité du ${short(from)} au ${short(to)}` };
}

/**
 * Comptabilité (print / save as PDF): the page's lines with its filters,
 * every patient at once, with the period's totals. Opened from the page's
 * « Exporter › PDF ».
 */
export default async function AccountingPrintPage({ searchParams }: PageProps<"/comptabilite">) {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "cashReports")) notFound();
	const { cabinet, spaces } = state.session;
	const filters = accountingFilters(await searchParams);
	const data = await apiGet<Accounting>(`/accounting/patients?${filters.apiQuery({ all: "1" })}`);
	const { totals, period } = data;
	const space = filters.space ? spaces?.spaces.find((s) => s.id === filters.space) : null;
	const multiSpace = (spaces?.spaces.length ?? 0) > 1;
	const applied = [
		multiSpace && `Espace : ${space ? spaceLabel(space) : "tous"}`,
		filters.coverages.length > 0 && `Mutuelle : ${filters.coverages.map((c) => COVERAGE_LABELS[c]).join(", ")}`,
		filters.balance && `Solde : ${filters.balance === "due" ? "reste dû" : "soldés"}`,
		filters.search && `Recherche : « ${filters.search} »`,
	].filter(Boolean);

	return (
		<div className="mx-auto max-w-4xl px-4 print:max-w-none print:px-0">
			<style>{"@page { size: A4; margin: 0; }"}</style>
			<article className="paper relative overflow-hidden rounded-xl border bg-white p-8 text-xs text-zinc-900 shadow-sm print:rounded-none print:border-0 print:p-6 print:shadow-none">
				<header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b pb-4">
					<div className="grid gap-0.5">
						<p className="text-base font-bold">{cabinet.name}</p>
						{cabinet.specialty && <p className="text-zinc-600">{cabinet.specialty}</p>}
						{cabinet.city && <p className="text-zinc-600">{cabinet.city}</p>}
					</div>
					<div className="grid gap-0.5 text-end">
						<h1 className="text-lg font-semibold">État comptable des patients</h1>
						<p className="text-zinc-600">
							Du {short(period.from)} au {short(period.to)}
						</p>
						<p className="text-zinc-500">Édité le {formatDate(new Date(), { hour: "2-digit", minute: "2-digit" })}</p>
					</div>
				</header>

				{applied.length > 0 && <p className="mb-4 text-zinc-600">{applied.join(" · ")}</p>}

				<dl className="mb-6 grid grid-cols-4 gap-2">
					{[
						["Patients", `${totals.patients}`, `${totals.visits} visite${totals.visits > 1 ? "s" : ""}`],
						["Facturé", mad(totals.billed), `Actes ${mad(totals.acts)} · remises ${mad(totals.discount)}`],
						[
							"Encaissé",
							mad(totals.paid),
							totals.billed > 0 ? `${Math.round((totals.paid / totals.billed) * 100)} % du facturé` : "",
						],
						["Reste dû", mad(totals.due), `${totals.patientsDue} patient${totals.patientsDue > 1 ? "s" : ""}`],
					].map(([label, value, hint]) => (
						<div key={label} className="rounded-lg border p-2.5">
							<dt className="text-[10px] tracking-wide text-zinc-500 uppercase">{label}</dt>
							<dd className="text-sm font-semibold tabular-nums">{value}</dd>
							{hint && <dd className="text-[10px] text-zinc-500">{hint}</dd>}
						</div>
					))}
				</dl>

				{data.patients.length === 0 ? (
					<p className="py-10 text-center text-zinc-500">Aucun patient pour ces filtres sur la période.</p>
				) : (
					<table className="w-full text-[10px] tabular-nums">
						<thead>
							<tr className="border-b text-zinc-500">
								<th className="py-1.5 pe-2 text-start font-normal">N°</th>
								<th className="py-1.5 pe-2 text-start font-normal">Patient</th>
								<th className="py-1.5 pe-2 text-start font-normal">Mutuelle</th>
								<th className="py-1.5 pe-2 text-end font-normal">Visites</th>
								<th className="py-1.5 pe-2 text-end font-normal">Actes</th>
								<th className="py-1.5 pe-2 text-end font-normal">Remise</th>
								<th className="py-1.5 pe-2 text-end font-normal">Facturé</th>
								<th className="py-1.5 pe-2 text-end font-normal">Encaissé</th>
								<th className="py-1.5 pe-2 text-end font-normal">Reste dû</th>
								<th className="py-1.5 text-end font-normal">Dernière visite</th>
							</tr>
						</thead>
						<tbody className="divide-y">
							{data.patients.map((p) => (
								<tr key={p.id} className="break-inside-avoid">
									<td className="py-1.5 pe-2 text-zinc-500">{formatFileNumber(p.fileNumber)}</td>
									<td className="py-1.5 pe-2 font-medium">
										{p.lastName} {p.firstName}
									</td>
									<td className="py-1.5 pe-2">
										{p.coverage === "private" && p.insurer ? p.insurer : COVERAGE_LABELS[p.coverage]}
									</td>
									<td className="py-1.5 pe-2 text-end">{p.visits}</td>
									<td className="py-1.5 pe-2 text-end whitespace-nowrap">{mad(p.acts)}</td>
									<td className="py-1.5 pe-2 text-end whitespace-nowrap">{p.discount > 0 ? `−${mad(p.discount)}` : "—"}</td>
									<td className="py-1.5 pe-2 text-end whitespace-nowrap">{mad(p.billed)}</td>
									<td className="py-1.5 pe-2 text-end whitespace-nowrap">{mad(p.paid)}</td>
									<td className={`py-1.5 pe-2 text-end whitespace-nowrap ${p.due > 0 ? "font-semibold text-red-700" : "text-zinc-500"}`}>
										{p.due > 0 ? mad(p.due) : "Soldé"}
									</td>
									<td className="py-1.5 text-end whitespace-nowrap">{formatDate(p.lastVisit, { day: "2-digit", month: "2-digit", year: "numeric" })}</td>
								</tr>
							))}
						</tbody>
						<tfoot>
							<tr className="border-t-2 font-semibold">
								<td className="py-2 pe-2" colSpan={3}>
									Total · {totals.patients} patient{totals.patients > 1 ? "s" : ""}
								</td>
								<td className="py-2 pe-2 text-end">{totals.visits}</td>
								<td className="py-2 pe-2 text-end whitespace-nowrap">{mad(totals.acts)}</td>
								<td className="py-2 pe-2 text-end whitespace-nowrap">
									{totals.discount > 0 ? `−${mad(totals.discount)}` : "—"}
								</td>
								<td className="py-2 pe-2 text-end whitespace-nowrap">{mad(totals.billed)}</td>
								<td className="py-2 pe-2 text-end whitespace-nowrap">{mad(totals.paid)}</td>
								<td className="py-2 pe-2 text-end whitespace-nowrap">{mad(totals.due)}</td>
								<td />
							</tr>
						</tfoot>
					</table>
				)}
			</article>
		</div>
	);
}
