import type { Metadata } from "next";
import { notFound } from "next/navigation";
import fr from "@/../messages/fr/common.json";
import { type Accounting, accountingFilters, actName, presetPeriod } from "@/lib/accounting";
import { formatDate } from "@/lib/format";
import { coverageLabel } from "@/lib/patients";
import { mad, METHOD_LABELS } from "@/lib/payments";
import { can } from "@/lib/permissions";
import { apiGet } from "@/lib/server-api";
import { getClinicState } from "@/lib/session";
import { spaceLabel } from "@/lib/spaces";

/** This page is always in French, whatever the interface language. */
const coverage = (name: string) => coverageLabel(name, (key) => fr.coverage[key.slice("coverage.".length) as keyof typeof fr.coverage]);

const short = (day: string) => formatDate(`${day}T12:00:00`, { day: "2-digit", month: "2-digit", year: "numeric" });

export async function generateMetadata({ searchParams }: PageProps<"/comptabilite">): Promise<Metadata> {
	const { range, preset } = accountingFilters(await searchParams);
	const { from, to } = range ?? presetPeriod(preset);
	return { title: `Comptabilité du ${short(from)} au ${short(to)}` };
}

/**
 * Comptabilité (print / save as PDF): the page's lines with its filters,
 * every visit at once, with the period's totals. Opened from the page's
 * « Exporter › PDF ».
 */
export default async function AccountingPrintPage({ searchParams }: PageProps<"/comptabilite">) {
	const state = await getClinicState();
	if (state.status !== "signed-in" || !can(state.session.user, "cashReports")) notFound();
	const { cabinet, spaces } = state.session;
	const filters = accountingFilters(await searchParams);
	const data = await apiGet<Accounting>(`/accounting/visits?${filters.apiQuery({ all: "1" })}`);
	const { totals, period } = data;
	const space = filters.space ? spaces?.spaces.find((s) => s.id === filters.space) : null;
	const multiSpace = (spaces?.spaces.length ?? 0) > 1;
	const applied = [
		multiSpace && `Espace : ${space ? spaceLabel(space) : "tous"}`,
		filters.coverages.length > 0 && `Mutuelle : ${filters.coverages.map(coverage).join(", ")}`,
		filters.sent && `À la mutuelle : ${filters.sent}`,
		filters.balance && `Solde : ${filters.balance === "due" ? "reste dû" : "soldés"}`,
		filters.search && `Recherche : « ${filters.search} »`,
	].filter(Boolean);

	return (
		<div className="mx-auto max-w-6xl px-4 print:max-w-none print:px-0">
			<style>{"@page { size: A4 landscape; margin: 0; }"}</style>
			<article className="paper relative overflow-hidden rounded-xl border bg-white p-8 text-xs text-zinc-900 shadow-sm print:rounded-none print:border-0 print:p-6 print:shadow-none">
				<header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b pb-4">
					<div className="grid gap-0.5">
						<p className="text-base font-bold">{cabinet.name}</p>
						{cabinet.specialty && <p className="text-zinc-600">{cabinet.specialty}</p>}
						{cabinet.city && <p className="text-zinc-600">{cabinet.city}</p>}
					</div>
					<div className="grid gap-0.5 text-end">
						<h1 className="text-lg font-semibold">État comptable des visites</h1>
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

				{data.visits.length === 0 ? (
					<p className="py-10 text-center text-zinc-500">Aucune visite pour ces filtres sur la période.</p>
				) : (
					<table className="w-full text-[10px] tabular-nums">
						<thead>
							<tr className="border-b text-zinc-500">
								<th className="py-1.5 pe-2 text-start font-normal">Date visite</th>
								<th className="py-1.5 pe-2 text-start font-normal">Patient</th>
								<th className="py-1.5 pe-2 text-start font-normal">Acte</th>
								<th className="py-1.5 pe-2 text-end font-normal">Montant payé</th>
								<th className="py-1.5 pe-2 text-start font-normal">Couverture</th>
								<th className="py-1.5 pe-2 text-start font-normal">Facture</th>
								<th className="py-1.5 pe-2 text-start font-normal">État de la mutuelle</th>
								<th className="py-1.5 pe-2 text-start font-normal">Mode de paiement</th>
								<th className="py-1.5 pe-2 text-start font-normal">Médecin</th>
							</tr>
						</thead>
						<tbody className="divide-y">
							{data.visits.map((v) => (
								<tr key={v.id} className="break-inside-avoid">
									<td className="py-1.5 pe-2 whitespace-nowrap">
										{formatDate(v.startsAt, { day: "2-digit", month: "2-digit", year: "numeric" })}
									</td>
									<td className="py-1.5 pe-2 font-medium">
										{v.lastName} {v.firstName}
									</td>
									<td className="py-1.5 pe-2">{v.acts.map(actName).join(", ")}</td>
									<td className="py-1.5 pe-3 text-end whitespace-nowrap">
										{mad(v.paid)}
										{v.due > 0 && <div className="text-[9px] text-red-700">reste {mad(v.due)}</div>}
									</td>
									<td className="py-1.5 pe-2">
										{v.coverage === "private" && v.insurer ? v.insurer : coverage(v.coverage)}
									</td>
									<td className="py-1.5 pe-2">{v.invoiced ? "Oui" : "Non"}</td>
									<td className="py-1.5 pe-2">
										{v.mutuelle ? "Oui" : "Non"}
									</td>
									<td className="py-1.5 pe-2">{v.methods.map((m) => METHOD_LABELS[m]).join(" + ") || "—"}</td>
									<td className="py-1.5">{v.practitioner}</td>
								</tr>
							))}
						</tbody>
						<tfoot>
							<tr className="border-t-2 font-semibold">
								<td className="py-2 pe-2" colSpan={3}>
									Total · {totals.visits} visite{totals.visits > 1 ? "s" : ""}
								</td>
								<td className="py-2 pe-3 text-end whitespace-nowrap">
									{mad(totals.paid)}
									{totals.due > 0 && <div className="text-[9px] text-red-700">reste {mad(totals.due)}</div>}
								</td>
								<td colSpan={5} />
							</tr>
						</tfoot>
					</table>
				)}
			</article>
		</div>
	);
}
