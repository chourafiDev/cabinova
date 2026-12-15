"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { IconCheckCircle, IconPrinter, IconSpinner } from "@/components/icons";
import { usePrintDialog } from "@/components/print-dialog";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/api-client";
import type { Certificate } from "@/lib/certificates";
import { type LabRequest, labRequestsKey } from "@/lib/lab-requests";
import { type Letter, lettersKey } from "@/lib/letters";
import type { Prescription } from "@/lib/prescriptions";

type Printable = { key: string; label: string; href: string };

/**
 * « Consultation terminée »: what « Terminer » saved for this visit
 * (ordonnance, certificats, bilans, comptes rendus, lettres), each printed
 * from here to hand to the patient; then back to the agenda.
 */
export function FinishSummary({ patientId, appointmentId }: { patientId: string; appointmentId: string }) {
	const t = useTranslations("dossier.headerActions");
	const ts = useTranslations("dossier.finishSummary");
	const router = useRouter();
	const openPrint = usePrintDialog();
	// Read again: « Terminer » has just saved them.
	const fresh = { refetchOnMount: "always" as const };
	const prescription = useQuery({
		queryKey: ["prescription-visit", appointmentId],
		queryFn: () => api<{ prescription: Prescription | null }>(`/prescriptions/visit/${appointmentId}`),
		...fresh,
	});
	const certificates = useQuery({
		queryKey: ["certificates", "visit", appointmentId],
		queryFn: () => api<Certificate[]>(`/certificates/visit/${appointmentId}`),
		...fresh,
	});
	const labRequests = useQuery({
		queryKey: labRequestsKey(patientId),
		queryFn: () => api<LabRequest[]>(`/lab-requests?patientId=${patientId}`),
		...fresh,
	});
	const reports = useQuery({
		queryKey: lettersKey(patientId, "report"),
		queryFn: () => api<Letter[]>(`/letters?patientId=${patientId}&kind=report`),
		...fresh,
	});
	const letters = useQuery({
		queryKey: lettersKey(patientId, "letter"),
		queryFn: () => api<Letter[]>(`/letters?patientId=${patientId}&kind=letter`),
		...fresh,
	});
	const loading = [prescription, certificates, labRequests, reports, letters].some((q) => q.isFetching);

	const ofVisit = <T extends { appointmentId: string | null }>(list: T[] | undefined) =>
		(list ?? []).filter((x) => x.appointmentId === appointmentId);
	/** One line per document; numbered when the visit has several of a kind. */
	const lines = <T extends { id: string; createdAt: string }>(list: T[], prefix: string, label: string, href: (x: T) => string) => {
		const ordered = list.toSorted((a, b) => a.createdAt.localeCompare(b.createdAt));
		return ordered.map((x, i) => ({
			key: `${prefix}-${x.id}`,
			label: ordered.length > 1 ? `${label} ${i + 1}` : label,
			href: href(x),
		}));
	};
	const rxLines = prescription.data?.prescription?.items.length ?? 0;
	const items: Printable[] = [
		...(rxLines > 0 ? [{ key: "rx", label: t("prescription", { count: rxLines }), href: `/ordonnances/${appointmentId}` }] : []),
		...lines((certificates.data ?? []).filter((c) => !c.cancelledAt), "cert", t("certificate"), (c) => `/certificats/${c.id}`),
		...lines(ofVisit(labRequests.data), "lab", t("labRequest"), (r) => `/bilans/${r.id}`),
		...lines(ofVisit(reports.data), "report", t("report"), (r) => `/lettres/${r.id}`),
		...lines(ofVisit(letters.data), "letter", t("letter"), (l) => `/lettres/${l.id}`),
	];
	const back = () => router.push("/appointments");

	return (
		<Dialog open onOpenChange={(open) => !open && back()}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<IconCheckCircle className="size-5 text-emerald-600" /> {ts("title")}
					</DialogTitle>
					<DialogDescription>{ts("description")}</DialogDescription>
				</DialogHeader>
				{items.length > 0 ? (
					<ul className="grid gap-2">
						{items.map((item) => (
							<li key={item.key} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm">
								<span className="min-w-0 truncate font-medium">{item.label}</span>
								<Button type="button" size="sm" variant="outline" onClick={() => openPrint(item.href)}>
									<IconPrinter /> {t("print")}
								</Button>
							</li>
						))}
					</ul>
				) : loading ? (
					<p className="text-muted-foreground flex items-center gap-2 text-sm">
						<IconSpinner className="size-4 animate-spin" /> {t("loading")}
					</p>
				) : (
					<p className="text-muted-foreground text-sm">{t("nothing")}</p>
				)}
				<DialogFooter>
					<Button type="button" onClick={back}>
						{ts("back")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
