"use client";

import { useEffect, useState } from "react";
import { IconLocation, IconQuote, IconSparkles, IconStarFilled } from "@/components/icons";
import { Carousel, type CarouselApi, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { cn } from "@/lib/utils";

/*
 * « Témoignages »: what doctors say, in a shadcn carousel on a light grey
 * band. The title sits on the left and the controls (‹, dots, ›) on the
 * right; each white card has a star rating, the quote and, under a hairline,
 * the doctor and their city. Borders only, no shadows.
 *
 * PLACEHOLDERS: these names, quotes and ratings are samples for the layout.
 * Replace them with real, consenting customers before the site goes live.
 */

type Testimonial = { quote: string; name: string; role: string; city: string; rating: number };

const TESTIMONIALS: Testimonial[] = [
	{
		quote: "Ma secrétaire voit les arrivées, je vois qui attend : plus besoin de sortir du cabinet pour savoir qui est le suivant.",
		name: "Dr Samira E.",
		role: "Généraliste",
		city: "Casablanca",
		rating: 4.8,
	},
	{
		quote: "Je tape le début du médicament, la base AMMPS fait le reste, et l’ordonnance s’imprime à mon en-tête.",
		name: "Dr Youssef B.",
		role: "Pédiatre",
		city: "Rabat",
		rating: 4.9,
	},
	{
		quote: "Encaissements, charges et impayés au même endroit : la fin de mois ne me prend plus un week-end.",
		name: "Dr Nadia T.",
		role: "Dermatologue",
		city: "Marrakech",
		rating: 4.7,
	},
	{
		quote: "Ma secrétaire a appris l’agenda et la caisse dès le premier jour, et le support a répondu à chaque question.",
		name: "Dr Karim A.",
		role: "Cardiologue",
		city: "Fès",
		rating: 4.8,
	},
	{
		quote: "Le dossier du patient, ses bilans et ses anciennes ordonnances sont là pendant la consultation. Je ne cherche plus rien.",
		name: "Dr Leila M.",
		role: "Gynécologue",
		city: "Tanger",
		rating: 4.6,
	},
];

function initials(name: string) {
	return name
		.replace(/^Dr\s+/, "")
		.replace(/\./g, "")
		.split(" ")
		.map((w) => w[0])
		.slice(0, 2)
		.join("");
}

/** Five small stars, the last one filled only as far as the rating goes. */
function Stars({ rating }: { rating: number }) {
	return (
		<span className="flex items-center gap-0.5" aria-hidden>
			{Array.from({ length: 5 }, (_, i) => {
				const fill = Math.max(0, Math.min(1, rating - i));
				return (
					<span key={i} className="relative size-4">
						<IconStarFilled className="absolute inset-0 size-4 text-gray-200" />
						<span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
							<IconStarFilled className="text-warning size-4 max-w-none" />
						</span>
					</span>
				);
			})}
		</span>
	);
}

/**
 * One quote: a quote mark in a soft plum tile and the rating on top, the
 * words, then the doctor (plum initials, specialty) and their city in a small
 * pill. On hover the border warms to plum and the quote tile fills.
 */
function Card({ t }: { t: Testimonial }) {
	return (
		<article className="group hover:border-primary/30 relative flex h-full flex-col overflow-hidden rounded-xl border bg-white p-6 transition-colors duration-300 sm:p-7">
			<div className="relative flex items-center justify-between gap-3">
				<span className="bg-accent text-primary group-hover:bg-primary group-hover:text-primary-foreground grid size-10 place-items-center rounded-xl transition-colors duration-300">
					<IconQuote className="size-5" />
				</span>
				<span className="flex items-center gap-2 rounded-full border px-2.5 py-1">
					<Stars rating={t.rating} />
					<span className="text-xs font-semibold tabular-nums">
						{t.rating.toLocaleString("fr-FR")}
						<span className="text-muted-foreground font-medium">/5</span>
						<span className="sr-only"> étoiles</span>
					</span>
				</span>
			</div>

			<blockquote className="text-foreground/85 relative mt-6 mb-8 text-[17px] leading-[1.7] text-pretty">« {t.quote} »</blockquote>

			<footer className="relative mt-auto flex items-center justify-between gap-3 border-t pt-5">
				<div className="flex min-w-0 items-center gap-3">
					<span className="bg-primary text-primary-foreground grid size-11 shrink-0 place-items-center rounded-full text-sm font-semibold tracking-wide ring-4">
						{initials(t.name)}
					</span>
					<span className="min-w-0">
						<span className="block truncate text-[15px] font-semibold">{t.name}</span>
						<span className="text-muted-foreground block text-[13px] leading-snug">{t.role}</span>
					</span>
				</div>
				<span className="text-muted-foreground flex shrink-0 items-center gap-1 rounded-full bg-gray-50 px-2.5 py-1.5 text-xs font-medium">
					<IconLocation className="text-primary size-3.5" />
					{t.city}
				</span>
			</footer>
		</article>
	);
}

/** Doctors' words, three cards at a time on large screens. */
export function Testimonials() {
	const [api, setApi] = useState<CarouselApi>();
	const [current, setCurrent] = useState(0);
	const [count, setCount] = useState(0);

	useEffect(() => {
		if (!api) return;
		const update = () => {
			setCount(api.scrollSnapList().length);
			setCurrent(api.selectedScrollSnap());
		};
		const frame = requestAnimationFrame(update);
		api.on("select", update);
		api.on("reInit", update);
		return () => {
			cancelAnimationFrame(frame);
			api.off("select", update);
			api.off("reInit", update);
		};
	}, [api]);

	return (
		<section id="temoignages" aria-labelledby="temoignages-title" className="py-14 sm:py-16">
			<Carousel setApi={setApi} opts={{ align: "start" }} className="mx-auto max-w-7xl px-6 sm:px-10" aria-label="Témoignages">
				<div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
					<div>
						<span className="bg-card inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium">
							<IconSparkles className="text-warning size-3.5" /> Témoignages
						</span>
						<h2 id="temoignages-title" className="mt-5 max-w-2xl text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
							Des cabinets mieux organisés, <span className="text-primary font-serif font-medium tracking-normal italic">ils en parlent</span>
						</h2>
					</div>

					<div className="flex items-center gap-4">
						<CarouselPrevious className="border-primary text-primary size-8 rounded-lg bg-transparent hover:bg-white" />
						<div className="flex items-center gap-1.5" role="tablist" aria-label="Choisir un témoignage">
							{Array.from({ length: count }, (_, i) => (
								<button
									key={i}
									type="button"
									role="tab"
									aria-selected={i === current}
									aria-label={`Témoignage ${i + 1}`}
									onClick={() => api?.scrollTo(i)}
									className={cn(
										"h-2.5 rounded-full transition-all",
										i === current ? "bg-warning w-8" : Math.abs(i - current) === 1 ? "w-2.5 bg-gray-400" : "w-2.5 bg-gray-300",
									)}
								/>
							))}
						</div>
						<CarouselNext className="bg-primary text-primary-foreground hover:bg-primary/90 size-8 rounded-lg border-0" />
					</div>
				</div>

				<CarouselContent className="-ms-5 mt-12">
					{TESTIMONIALS.map((t) => (
						<CarouselItem key={t.name} className="ps-5 md:basis-1/2 lg:basis-1/3">
							<Card t={t} />
						</CarouselItem>
					))}
				</CarouselContent>
			</Carousel>
		</section>
	);
}
