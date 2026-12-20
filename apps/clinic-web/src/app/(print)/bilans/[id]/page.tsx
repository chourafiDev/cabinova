import { RICH_HEADINGS } from "@/lib/rich-text";
import { LetterheadFooter, LetterheadHeader, LetterheadWatermark, letterheadStyle } from "@/components/letterhead";
import { differenceInMonths, differenceInYears, parseISO } from "date-fns";
import type { Metadata } from "next";
import { formatDate } from "@/lib/format";
import type { PrintedLabRequest } from "@/lib/lab-requests";
import { formatFileNumber, formatPhone } from "@/lib/patients";
import { apiGet } from "@/lib/server-api";
import { cn } from "@/lib/utils";

/** A5 like the ordonnance by default; A4 for full-page paper. */
const FORMATS = {
	a5: { label: "A5", width: "w-[148mm]", height: "min-h-[210mm]", page: "A5", text: "text-[12.5px]" },
	a4: { label: "A4", width: "w-[210mm]", height: "min-h-[297mm]", page: "A4", text: "text-sm" },
} as const;
type Format = keyof typeof FORMATS;

export async function generateMetadata({ params }: PageProps<"/bilans/[id]">): Promise<Metadata> {
	const r = await apiGet<PrintedLabRequest>(`/lab-requests/${(await params).id}/print`);
	return { title: `Bilan ${r.companion?.name ?? `${r.patient.firstName} ${r.patient.lastName}`}` };
}

/** "34 ans", or "18 mois" for a toddler, on the day of the bilan. */
function ageAt(birthDate: string | null, date: string) {
	if (!birthDate) return null;
	const years = differenceInYears(new Date(date), parseISO(birthDate));
	if (years >= 2) return `${years} ans`;
	return `${differenceInMonths(new Date(date), parseISO(birthDate))} mois`;
}

/**
 * Bilan biologique (print / save as PDF), on the cabinet's letterhead: the
 * doctor, the patient, the analyses as written (sanitized by the API), the
 * place and date, the signature. In French, like ordonnances in Morocco.
 */
export default async function LabRequestPage({ params, searchParams }: PageProps<"/bilans/[id]">) {
	const [{ id }, query] = await Promise.all([params, searchParams]);
	const format: Format = query.format === "a4" ? "a4" : "a5";
	const f = FORMATS[format];
	const r = await apiGet<PrintedLabRequest>(`/lab-requests/${id}/print`);
	const lh = r.letterhead;
	const { cabinet, space, patient } = r;
	const address = [space.address ?? cabinet.address, space.city ?? cabinet.city].filter(Boolean).join(", ");
	const phone = space.phone ?? cabinet.phone;
	const city = space.city ?? cabinet.city;
	const age = ageAt(patient.birthDate, r.createdAt);
	const adult = age !== null && !age.endsWith("mois") && Number.parseInt(age, 10) >= 18;
	const title = adult || age === null ? (patient.sex === "female" ? "Mme " : "M. ") : "";
	// For someone with the patient: their name in place of the patient's, the patient below.
	const companion = r.companion;

	return (
		<div className="flex flex-col items-center gap-4 px-4 print:block print:px-0">
			{/* The paper size the browser prints on. */}
			<style>{`@page { size: ${f.page}; margin: 0; }`}</style>

			{/* No toolbar: printed from the app's print dialog, which reads these for its A5 / A4 switch. */}
			<nav hidden>
				{(Object.keys(FORMATS) as Format[]).map((key) => (
					<a key={key} href={`?format=${key}`}>
						{FORMATS[key].label}
					</a>
				))}
			</nav>

			<article
				className={cn(
					"paper relative isolate flex max-w-full flex-col bg-white p-[12mm] text-zinc-900 shadow-sm print:max-w-none print:shadow-none",
					f.width,
					f.height,
					f.text,
					// One sheet: a hair under the page, or the browser adds a blank one.
					format === "a5" ? "print:h-[209mm]" : "print:h-[296mm]",
				)}
				style={lh ? letterheadStyle(lh) : undefined}
			>
				<LetterheadWatermark letterhead={lh} />
				{lh ? (
					<LetterheadHeader letterhead={lh} />
				) : (
					<header className="border-primary flex items-start justify-between gap-6 border-b-2 pb-3">
						<div className="grid gap-0.5">
							<p className="text-primary text-base leading-tight font-bold">{r.practitioner}</p>
							{cabinet.specialty && <p className="font-medium">{cabinet.specialty}</p>}
							<p className="text-zinc-600">{cabinet.legalName ?? cabinet.name}</p>
						</div>
						<div className="grid gap-0.5 text-end text-xs text-zinc-600">
							{address && <p>{address}</p>}
							{phone && <p>Tél. {formatPhone(phone)}</p>}
							<p>{cabinet.email}</p>
						</div>
					</header>
				)}

				{lh && !companion ? (
				<div className="mt-6 flex items-baseline justify-between gap-6">
					<p className="font-semibold">
						{title}
						{patient.firstName} {patient.lastName}
					</p>
					<p>
						{city ? `${city}, le ` : "Le "}
						{formatDate(r.createdAt)}
					</p>
				</div>
				) : (
					<p className="mt-5 text-end">
						{city ? `${city}, le ` : "Le "}
						{formatDate(r.createdAt)}
					</p>
				)}

				{lh && !companion ? null : companion ? (
					<div className="mt-4 grid gap-0.5">
						<p>
							<span className="text-zinc-500">Nom : </span>
							<strong>{companion.name}</strong>
						</p>
						<p className="text-zinc-600">
							Accompagnant(e) de {title}
							{patient.firstName} {patient.lastName} ({formatFileNumber(patient.fileNumber)})
						</p>
					</div>
				) : (
					<div className="mt-4 grid gap-0.5">
						<p>
							<span className="text-zinc-500">Patient : </span>
							<strong>
								{title}
								{patient.firstName} {patient.lastName}
							</strong>
						</p>
						<p className="text-zinc-600">
							{[age && `Âge : ${age}`, formatFileNumber(patient.fileNumber)].filter(Boolean).join("  ·  ")}
						</p>
					</div>
				)}

				<h1 className="mt-6 mb-5 text-center text-base font-semibold tracking-[0.3em] uppercase">Bilan biologique</h1>

				{/* Sanitized by the API: the editor's formatting only, no scripts or links. */}
				<div
					className={`leading-relaxed ${RICH_HEADINGS} [&_li]:mb-1 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:ps-6 [&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:ps-6`}
					dangerouslySetInnerHTML={{ __html: r.body }}
				/>

				<footer className="mt-auto flex justify-end pt-6">
					<div className="grid h-24 w-48 place-items-end rounded-lg border border-dashed p-2 text-xs text-zinc-500">
						Cachet et signature
					</div>
				</footer>
				{lh && <LetterheadFooter letterhead={lh} pad="12mm" className="mt-6" />}
			</article>
		</div>
	);
}
