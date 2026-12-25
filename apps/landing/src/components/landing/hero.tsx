import Image from "next/image";
import {
	IconCalendarCheck,
	IconDocument,
	IconReceipt,
} from "@/components/icons";
import { demoHref, SPECIALTIES, TRIAL_DAYS } from "@/lib/site";
import { cn } from "@/lib/utils";

/*
 * First screen, split in two: the promise on white at the start (a label,
 * the title, two buttons, two figures), the product
 * at the end, on a photo of a plum stethoscope on dark satin (glass cards
 * of a visit's paperwork floating over it).
 */

/** The two figures under the buttons. */
const STATS = [
	{ value: `${SPECIALTIES.length}+`, label: "Spécialités" },
	{ value: `${TRIAL_DAYS} jours`, label: "Essai gratuit" },
];

export function Hero() {
	return (
		<section className="relative grid min-h-svh lg:grid-cols-2">
			<Promise />
			<Stage />
		</section>
	);
}

function Promise() {
	return (
		<div className="relative flex flex-col justify-center overflow-hidden px-6 pt-28 pb-12 sm:px-10 lg:px-14 lg:pt-32 xl:px-20">
			<div className="max-w-xl">
				<p className="text-muted-foreground flex items-center gap-3 text-xs font-semibold tracking-[0.2em] uppercase motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-700 [animation-fill-mode:both]">
					<span className="bg-primary/50 h-px w-14" /> Premier Logiciel médical
					AU maroc
				</p>

				<h1 className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-700 [animation-fill-mode:both] motion-safe:delay-100 mt-6 text-[2.75rem] leading-[1.02] font-bold tracking-tight sm:text-[3.75rem] xl:text-[4.25rem]">
					Le logiciel qui
					<br /> organise votre
					<br />{" "}
					<span className="text-primary font-serif font-medium tracking-normal italic">
						cabinet médical
					</span>
				</h1>

				<p className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-700 [animation-fill-mode:both] motion-safe:delay-200 text-muted-foreground mt-6 max-w-md text-base leading-relaxed text-pretty sm:text-lg">
					Agenda, salle d’attente, dossiers patients et encaissements, pour le
					médecin et la secrétaire, dans une base de données dédiée à votre
					cabinet.
				</p>

				<div className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-700 [animation-fill-mode:both] motion-safe:delay-300 mt-20 flex flex-wrap items-center gap-x-7 gap-y-4">
					<a
						href={demoHref}
						className="btn-3d bg-primary text-primary-foreground text-[15px] flex h-11 items-center px-7 font-semibold"
					>
						Essayer {TRIAL_DAYS} jours gratuitement
					</a>
					<a
						href="#fonctionnalites"
						className="text-foreground flex h-12 items-center text-[15px] gap-2 font-semibold underline decoration-[1.5px] underline-offset-[6px] transition hover:decoration-primary"
					>
						Comment ça marche
					</a>
				</div>
			</div>
		</div>
	);
}

/** The photo stage: three glass cards floating. */
function Stage() {
	return (
		<div className="relative flex min-h-[38rem] flex-col overflow-hidden bg-[#0f1a24] text-white px-6 pt-28 pb-8 sm:px-10 lg:min-h-0 lg:pt-32">
			<Image
				src="/hero-phone-stethoscope.jpg"
				alt=""
				fill
				priority
				sizes="(min-width: 1024px) 50vw, 100vw"
				className="object-cover object-center"
			/>
			{/* A dark veil so the cards read, and a soft plum light. */}
			<div
				aria-hidden
				className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-black/10 to-black/45"
			/>
			<div
				aria-hidden
				className="pointer-events-none absolute -bottom-24 -left-24 size-[26rem] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--brand)_45%,transparent),transparent)] blur-2xl"
			/>

			<div className="motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-1000 motion-safe:delay-300 [animation-fill-mode:both] relative mx-auto flex w-full max-w-md flex-1 items-center justify-center [perspective:1400px]">
				<div className="relative h-[28rem] w-full">
					<GlassCard className="animate-[hero-float_7s_ease-in-out_infinite] top-0 left-[3%] sm:left-0 [transform:rotateZ(-16deg)_rotateY(14deg)]">
						<CardHead icon={IconCalendarCheck} label="Rendez-vous" />
						<p className="mt-6 font-mono text-3xl tracking-wider">10:30</p>
						<p className="mt-1 text-white/70 text-sm">Mardi · Consultation</p>
						<CardFoot
							left={["Patient", "Salma A."]}
							right={["Médecin", "Dr Kamal"]}
						/>
					</GlassCard>

					<GlassCard className="animate-[hero-float_8s_ease-in-out_-2s_infinite] top-28 left-[30%] z-10 sm:left-[34%] [transform:rotateZ(8deg)_rotateY(-10deg)]">
						<CardHead icon={IconDocument} label="Ordonnance" />
						<ul className="mt-5 grid gap-1.5 text-white/80 text-sm">
							<li>Amoxicilline 1 g · 2×/j</li>
							<li>Paracétamol 500 mg</li>
							<li className="text-white/50">Pendant 7 jours</li>
						</ul>
						<CardFoot left={["Le", "21/12/2026"]} right={["N°", "ORD-0412"]} />
					</GlassCard>

					<GlassCard className="animate-[hero-float_9s_ease-in-out_-4s_infinite] top-60 left-[2%] z-20 hidden sm:block [transform:rotateZ(-6deg)_rotateY(12deg)]">
						<CardHead icon={IconReceipt} label="Reçu" />
						<p className="mt-6 font-mono text-3xl tracking-wider">300 MAD</p>
						<p className="mt-1 text-white/70 text-sm">Trois cents dirhams</p>
						<CardFoot
							left={["Réglé", "Espèces"]}
							right={["N°", "R-2026-118"]}
						/>
					</GlassCard>
				</div>
			</div>
		</div>
	);
}

function GlassCard({
	className,
	children,
}: {
	className?: string;
	children: React.ReactNode;
}) {
	return (
		<div
			className={cn(
				"absolute w-56 overflow-hidden rounded-2xl bg-white/[0.08] p-5 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.7)] backdrop-blur-xl sm:w-72",
				className,
			)}
		>
			{/* A faint plum light caught inside the glass. */}
			<div
				aria-hidden
				className="pointer-events-none absolute -end-16 -bottom-20 size-56 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--brand)_85%,white_15%),transparent)] opacity-70 blur-xl"
			/>
			<div className="relative">{children}</div>
		</div>
	);
}

function CardHead({
	icon: Icon,
	label,
}: {
	icon: React.ComponentType<{ className?: string }>;
	label: string;
}) {
	return (
		<div className="flex items-center justify-between">
			<span className="text-xs font-semibold text-white/80 tracking-[0.2em] uppercase">
				{label}
			</span>
			<span className="flex size-9 items-center justify-center rounded-lg border border-white/5 bg-white/10">
				<Icon className="size-5" />
			</span>
		</div>
	);
}

function CardFoot({
	left,
	right,
}: {
	left: [string, string];
	right: [string, string];
}) {
	return (
		<div className="mt-6 flex items-end justify-between gap-3 text-sm">
			{[left, right].map(([k, v]) => (
				<div key={k} className="min-w-0 last:text-end">
					<p className="text-[10px] text-white/50 tracking-wide uppercase">
						{k}
					</p>
					<p className="truncate font-medium">{v}</p>
				</div>
			))}
		</div>
	);
}
