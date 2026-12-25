import type { ComponentType, ReactNode } from "react";
import {
	IconArrowRight,
	IconHealth,
	IconLanguage,
	IconMoney,
	IconShieldCheck,
	IconSparkles,
} from "@/components/icons";
import { DurationMock, TeamMock, WaitingMock } from "@/components/landing/feature-mocks";
import { SpecialtyPile } from "@/components/landing/specialties";
import { SPECIALTIES } from "@/lib/site";

/*
 * Second screen, « Pourquoi Cabinova »: a centred title, then one grey panel.
 * On top, three cards each with a small drawing of the app (the waiting
 * room, the doctor and the secretary working together, the length of a
 * visit); underneath, a white strip with three more points beside an icon.
 * Each one links to the full list of features. The drawings are of the app,
 * not live data. Borders only, no shadows.
 */

const accent = "text-primary font-serif font-normal tracking-normal italic";
const MORE = "#modules";

export function Features() {
	return (
		<section id="fonctionnalites" className="py-14 sm:py-16">
			<div className="mx-auto max-w-7xl px-6 sm:px-10">
				<div className="mx-auto max-w-2xl text-center">
					<span className="bg-card inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium">
						<IconSparkles className="text-primary size-3.5" /> Pourquoi Cabinova
					</span>
					<h2 className="mt-5 text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
						Tout pour un cabinet <span className={accent}>mieux organisé</span>
					</h2>
					<p className="text-muted-foreground mx-auto mt-2 max-w-lg text-base leading-relaxed sm:text-lg">
						Planifier les visites, travailler à deux et encaisser sans erreur, au même endroit.
					</p>
				</div>

				<div className="mt-14 grid gap-3 rounded-2xl bg-gray-100/70 p-3 sm:p-4">
					<div className="grid gap-3 md:grid-cols-3">
						<Card title="Rendez-vous en un clic" text="Le patient, l’heure libre, le motif : c’est réservé, et l’agenda du médecin suit aussitôt.">
							<WaitingMock />
						</Card>
						<Card title="Médecin et secrétaire en temps réel" text="Arrivées, consultations et encaissements se voient des deux côtés, sans se déplacer.">
							<TeamMock />
						</Card>
						<Card title="Des créneaux sur mesure" text="Choisissez l’heure de début et de fin, ou une durée toute faite selon le motif.">
							<DurationMock />
						</Card>
					</div>

					<div className="grid gap-10 rounded-xl bg-white p-6 sm:p-8 md:grid-cols-3 md:gap-6">
						<Point icon={IconMoney} title="Encaissement immédiat" text="Un reçu numéroté, le montant en lettres, prêt dès le paiement." />
						<Point icon={IconLanguage} title="Français et arabe" text="Chacun choisit sa langue : l’interface en français, ou en arabe de droite à gauche." />
						<Point icon={IconShieldCheck} title="Dossiers protégés" text="Une base de données par cabinet, et l’accès aux dossiers chiffré." />
					</div>

					{/* The specialties, as a pile of pills beside the pitch. */}
					<div className="grid items-center gap-8 overflow-hidden rounded-xl bg-white p-6 sm:p-8 md:grid-cols-[1fr_1.4fr]">
						<div className="flex flex-col">
							<span className="text-primary grid size-12 place-items-center rounded-lg bg-gray-50">
								<IconHealth className="size-5" />
							</span>
							<h3 className="mt-5 text-lg font-semibold tracking-tight">{SPECIALTIES.length}+ spécialités, un seul logiciel</h3>
							<p className="text-muted-foreground mt-2 text-[15px] leading-relaxed">
								Du généraliste au spécialiste, chaque cabinet garde ses propres actes, motifs et tarifs.
							</p>
							<div>
								<More />
							</div>
						</div>
						<div className="overflow-hidden rounded-lg bg-gray-50 px-2 pt-2">
							<SpecialtyPile className="h-56 sm:h-56" />
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}

function More() {
	return (
		<a href={MORE} className="btn-line px-3.5 py-1.5 group text-primary mt-6 inline-flex items-center gap-2 text-[15px] font-semibold">
			En savoir plus
			<IconArrowRight className="size-4 transition group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
		</a>
	);
}

function Card({ title, text, children }: { title: string; text: string; children: ReactNode }) {
	return (
		<article className="flex flex-col rounded-xl bg-white p-3">
			<div aria-hidden className="flex h-64 items-center justify-center overflow-hidden rounded-lg bg-gray-50 p-4">
				{children}
			</div>
			<div className="flex flex-1 flex-col px-3 pt-6 pb-4">
				<h3 className="text-lg font-semibold tracking-tight">{title}</h3>
				<p className="text-muted-foreground mt-2 text-[15px] leading-relaxed">{text}</p>
				<div className="mt-auto">
					<More />
				</div>
			</div>
		</article>
	);
}

function Point({ icon: Icon, title, text }: { icon: ComponentType<{ className?: string }>; title: string; text: string }) {
	return (
		<div className="flex flex-col">
			<span className="text-primary grid size-12 place-items-center rounded-lg bg-gray-50">
				<Icon className="size-5" />
			</span>
			<h3 className="mt-5 text-lg font-semibold tracking-tight">{title}</h3>
			<p className="text-muted-foreground mt-2 text-[15px] leading-relaxed">{text}</p>
			<div className="mt-auto">
				<More />
			</div>
		</div>
	);
}
