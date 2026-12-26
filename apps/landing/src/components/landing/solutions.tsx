import type { ComponentType } from "react";
import { IconChart, IconClock, IconReceipt, IconSparkles, IconUsers } from "@/components/icons";
import { PlumBackdrop } from "@/components/ui/plum-backdrop";
import { Stagger, StaggerItem } from "@/components/ui/reveal";
import { cn } from "@/lib/utils";

/*
 * « Nos solutions »: a centred title over four points in a 2 × 2 grid. Thin
 * lines cross between them with a small ring where they meet; each point
 * has its icon in a bordered circle, tinted with one colour of the palette.
 * The whole section sits in a plum panel with a still backdrop (soft
 * glows, a dot grid), white text and lines. No
 * shadows, and no figures we can't back up.
 */

const accent = "font-serif font-normal tracking-normal italic text-[color-mix(in_oklab,var(--brand)_25%,white)]";

const POINTS: { icon: ComponentType<{ className?: string }>; tone: string; title: string; text: string }[] = [
	{
		icon: IconUsers,
		tone: "text-primary",
		title: "Toute l’équipe sur la même page",
		text: "Le médecin et la secrétaire voient le même agenda, la même salle d’attente et la même caisse, mis à jour en temps réel.",
	},
	{
		icon: IconClock,
		tone: "text-[var(--success)]",
		title: "Moins de temps sur l’administratif",
		text: "Ordonnances, reçus et dossiers se remplissent en quelques clics, pour passer plus de temps avec vos patients.",
	},
	{
		icon: IconReceipt,
		tone: "text-[var(--warning-strong)]",
		title: "Aucun paiement oublié",
		text: "Chaque visite réglée donne un reçu numéroté, et les impayés remontent d’eux-mêmes pour relancer au bon moment.",
	},
	{
		icon: IconChart,
		tone: "text-[var(--info)]",
		title: "Votre activité en clair",
		text: "Visites, motifs, encaissements et charges, mois après mois, pour piloter le cabinet avec de vrais chiffres.",
	},
];

export function Solutions() {
	return (
		<section id="solutions" className="py-14 sm:py-16">
			<div className="mx-auto max-w-7xl px-6 sm:px-10">
			<div className="bg-primary text-primary-foreground relative isolate overflow-hidden rounded-2xl px-6 py-14 sm:px-10 sm:py-16">
				<PlumBackdrop />
				<div className="relative mx-auto max-w-2xl text-center">
					<span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-medium">
						<IconSparkles className="text-warning size-3.5" /> Nos solutions
					</span>
					<h2 className="mt-5 text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
						Un cabinet plus simple <span className={accent}>à faire tourner</span>
					</h2>
				</div>

				<div className="relative mt-14">
					{/* The cross between the four points, with a ring where the lines meet. */}
					<div aria-hidden className="pointer-events-none absolute inset-0 hidden md:block">
						<span className="absolute top-6 bottom-[calc(50%+1.25rem)] start-[49.9%] border-s border-dashed border-white/25" />
						<span className="absolute top-[calc(50%+1.25rem)] bottom-6 start-[49.9%] border-s border-dashed border-white/25" />
						<span className="absolute start-0 end-[calc(50%+1.25rem)] top-1/2 border-t border-dashed border-white/25" />
						<span className="absolute start-[calc(50%+1.25rem)] end-0 top-1/2 border-t border-dashed border-white/25" />
						<span className="absolute start-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/30 bg-primary rtl:translate-x-1/2" />
					</div>

					<Stagger className="grid gap-12 md:grid-cols-2 md:gap-0">
						{POINTS.map(({ icon: Icon, tone, title, text }) => (
							<StaggerItem key={title} className="flex flex-col items-center px-4 text-center md:px-12 md:py-12">
								<span className={cn("grid size-12 place-items-center rounded-full bg-white", tone)}>
									<Icon className="size-5" />
								</span>
								<h3 className="mt-5 text-lg font-semibold tracking-tight">{title}</h3>
								<p className="mt-2 max-w-sm text-white/70 text-[15px] leading-relaxed">{text}</p>
							</StaggerItem>
						))}
					</Stagger>
				</div>
			</div>
			</div>
		</section>
	);
}
