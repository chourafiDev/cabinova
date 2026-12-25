import Link from "next/link";
import { IconArrowRight, IconDocumentSolid } from "@/components/icons";

/*
 * « Guides », the last section before the footer, laid out like a blog
 * teaser: the title on the left and a line on the right, then three picture
 * cards. Cabinova has no blog, so the cards open real pages of the
 * documentation; the reading time is worked out from each page's length.
 */

const accent = "text-primary font-serif font-normal tracking-normal italic";

const GUIDES = [
	{
		href: "/docs/demarrer/premiers-pas",
		topic: "Démarrer",
		minutes: 2,
		title: "Premiers pas : de votre invitation au premier rendez-vous",
		image: "/hero-stethoscope-plum.jpg",
		position: "object-center",
	},
	{
		href: "/docs/encaissements/encaisser",
		topic: "Encaissements",
		minutes: 2,
		title: "Encaisser une visite : actes, paiement et reçu en quelques clics",
		image: "/solutions-stethoscope.jpg",
		position: "object-[50%_30%]",
	},
	{
		href: "/docs/securite/double-authentification",
		topic: "Sécurité",
		minutes: 2,
		title: "Double authentification : protéger l’accès aux dossiers de vos patients",
		image: "/specialties-pattern.jpg",
		position: "object-center",
	},
];

export function Guides() {
	return (
		<section id="guides" aria-labelledby="guides-title" className="py-14 sm:py-16">
			<div className="mx-auto max-w-7xl px-6 sm:px-10">
				<span className="bg-card inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium">
					<IconDocumentSolid className="text-primary size-3.5" /> Guides
				</span>
				<div className="mt-5 grid gap-6 lg:grid-cols-2 lg:items-end lg:gap-16">
					<h2 id="guides-title" className="max-w-xl text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
						Prenez Cabinova en main <span className={accent}>pas à pas</span>
					</h2>
					<p className="text-muted-foreground max-w-xl text-base leading-relaxed sm:text-lg">
						Des guides courts pour le médecin et la secrétaire : bien démarrer, encaisser une visite, protéger vos comptes. Toute
						la documentation est en ligne, en français.
					</p>
				</div>

				<div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-6">
					{GUIDES.map((g) => (
						<Link key={g.href} href={g.href} className="group flex flex-col">
							<div className="relative aspect-[4/4.4] overflow-hidden rounded-xl bg-gray-100">
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img
									src={g.image}
									alt=""
									className={`absolute inset-0 size-full object-cover ${g.position} transition-transform duration-700 ease-out group-hover:scale-105`}
								/>
								<span className="absolute start-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold">{g.topic}</span>
							</div>
							<p className="text-muted-foreground mt-5 text-sm">Guide · {g.minutes} min de lecture</p>
							<h3 className="group-hover:text-primary mt-2 mb-5 text-xl leading-snug font-semibold tracking-tight text-pretty transition-colors">
								{g.title}
							</h3>
							<div className="mt-auto flex items-center justify-between border-t pt-4 text-sm">
								<span className="text-muted-foreground">Équipe Cabinova</span>
								<span className="flex items-center gap-1.5 font-semibold">
									Lire le guide
									<IconArrowRight className="size-4 transition-transform group-hover:translate-x-1 rtl:rotate-180" />
								</span>
							</div>
						</Link>
					))}
				</div>
			</div>
		</section>
	);
}
