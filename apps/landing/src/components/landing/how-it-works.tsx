"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef, type ComponentType, type ReactNode } from "react";
import {
	IconArrowRight,
	IconCalendarCheck,
	IconCheck,
	IconDevices,
	IconLanguage,
	IconMail,
	IconServer,
	IconShieldCheck,
	IconSparkles,
} from "@/components/icons";
import { demoHref, TRIAL_DAYS } from "@/lib/site";

/*
 * « Comment ça marche » (#comment, the hero's second button): how a cabinet
 * gets started, in three steps on a dashed line, each with a small drawing
 * made of shapes and icons (never a screen of the app). Then a band of
 * reassurances and the two calls to action. Only claims the product backs
 * up: the trial, the browser, French and Arabic, one database per cabinet,
 * health data seen by doctors only.
 */

const accent = "text-primary font-serif font-normal tracking-normal italic";

const REASSURANCES: { icon: ComponentType<{ className?: string }>; title: string; text: string }[] = [
	{ icon: IconDevices, title: "Rien à installer", text: "Tout se passe dans le navigateur." },
	{ icon: IconLanguage, title: "Français et arabe", text: "Le logiciel dans les deux langues." },
	{ icon: IconServer, title: "Une base par cabinet", text: "Vos données ne sont mêlées à aucune autre." },
	{ icon: IconShieldCheck, title: "Secret médical", text: "Les données de santé, pour vos médecins seulement." },
];

/** Plays once, when the drawing comes into view. */
function useSeen() {
	const ref = useRef<HTMLDivElement>(null);
	const seen = useInView(ref, { once: true, amount: 0.5 });
	const reduce = useReducedMotion();
	return { ref, on: seen || !!reduce, reduce: !!reduce };
}

function Stage({ children, innerRef }: { children: ReactNode; innerRef: React.Ref<HTMLDivElement> }) {
	return (
		<div
			ref={innerRef}
			className="relative grid h-44 place-items-center overflow-hidden rounded-lg border bg-gray-50 bg-[radial-gradient(rgb(0_0_0/0.06)_1px,transparent_1px)] bg-[size:16px_16px]"
		>
			{children}
		</div>
	);
}

/** Step 1: the request goes out, the invitation comes back. */
function Invite() {
	const { ref, on } = useSeen();
	return (
		<Stage innerRef={ref}>
			<div className="flex items-center gap-3">
				<motion.span
					initial={{ opacity: 0, x: -10 }}
					animate={on ? { opacity: 1, x: 0 } : {}}
					transition={{ duration: 0.5 }}
					className="rounded-full border bg-white px-3.5 py-1.5 text-xs font-semibold"
				>
					Demande de démo
				</motion.span>
				<motion.span
					initial={{ opacity: 0 }}
					animate={on ? { opacity: 1 } : {}}
					transition={{ delay: 0.4 }}
					className="text-muted-foreground"
				>
					<IconArrowRight className="size-4" />
				</motion.span>
				<motion.span
					initial={{ scale: 0.6, opacity: 0 }}
					animate={on ? { scale: 1, opacity: 1 } : {}}
					transition={{ type: "spring", stiffness: 260, damping: 15, delay: 0.7 }}
					className="bg-primary text-primary-foreground relative grid size-14 place-items-center rounded-2xl"
				>
					<IconMail className="size-6" />
					<motion.span
						initial={{ scale: 0 }}
						animate={on ? { scale: 1 } : {}}
						transition={{ type: "spring", stiffness: 400, damping: 14, delay: 1.1 }}
						className="bg-sun text-foreground absolute -end-1.5 -top-1.5 grid size-5 place-items-center rounded-full text-[10px] font-bold"
					>
						1
					</motion.span>
				</motion.span>
			</div>
		</Stage>
	);
}

/** Step 2: three things to prepare, ticked one after the other. */
function Prepare() {
	const { ref, on } = useSeen();
	const items = ["Vos horaires", "Vos tarifs", "Votre équipe"];
	return (
		<Stage innerRef={ref}>
			<ul className="grid w-48 gap-2">
				{items.map((item, i) => (
					<motion.li
						key={item}
						initial={{ opacity: 0, y: 8 }}
						animate={on ? { opacity: 1, y: 0 } : {}}
						transition={{ delay: i * 0.15 }}
						className="flex items-center gap-2.5 rounded-lg border bg-white px-3 py-2 text-xs font-semibold"
					>
						<span className="relative grid size-4 place-items-center rounded-full border">
							<motion.span
								initial={{ scale: 0 }}
								animate={on ? { scale: 1 } : {}}
								transition={{ type: "spring", stiffness: 420, damping: 16, delay: 0.6 + i * 0.35 }}
								className="bg-primary text-primary-foreground absolute inset-[-1px] grid place-items-center rounded-full"
							>
								<IconCheck className="size-2.5" />
							</motion.span>
						</span>
						{item}
					</motion.li>
				))}
			</ul>
		</Stage>
	);
}

/** Step 3: the first patients of the day. */
function Welcome() {
	const { ref, on } = useSeen();
	const people = [
		{ initials: "SB", tone: "bg-primary text-primary-foreground" },
		{ initials: "KA", tone: "bg-sun text-foreground" },
		{ initials: "YM", tone: "bg-foreground text-white" },
	];
	return (
		<Stage innerRef={ref}>
			<div className="flex flex-col items-center gap-3">
				<div className="flex items-center">
					{people.map((p, i) => (
						<motion.span
							key={p.initials}
							initial={{ opacity: 0, scale: 0.5 }}
							animate={on ? { opacity: 1, scale: 1 } : {}}
							transition={{ type: "spring", stiffness: 300, damping: 16, delay: i * 0.18 }}
							className={`grid size-11 place-items-center rounded-full border-[3px] border-gray-50 text-xs font-bold ${p.tone} ${i ? "-ms-3" : ""}`}
						>
							{p.initials}
						</motion.span>
					))}
				</div>
				<motion.span
					initial={{ opacity: 0, y: 6 }}
					animate={on ? { opacity: 1, y: 0 } : {}}
					transition={{ delay: 0.7 }}
					className="inline-flex items-center gap-1.5 rounded-full border bg-white px-3 py-1.5 text-xs font-semibold"
				>
					<IconCalendarCheck className="text-primary size-3.5" /> Premiers rendez-vous
				</motion.span>
			</div>
		</Stage>
	);
}

const STEPS: { title: string; text: string; drawing: () => ReactNode }[] = [
	{
		title: "Vous nous contactez",
		text: "Demandez une démo ou votre essai : nous créons votre cabinet et vous recevez une invitation par e-mail.",
		drawing: Invite,
	},
	{
		title: "Vous préparez le cabinet",
		text: "Horaires, tarifs, médecins et secrétaire. Une liste « Bien démarrer » et une visite guidée vous accompagnent.",
		drawing: Prepare,
	},
	{
		title: "Vous recevez vos patients",
		text: "Rendez-vous, salle d’attente, dossiers et encaissements : tout le cabinet au même endroit, dès le premier jour.",
		drawing: Welcome,
	},
];

export function HowItWorks() {
	return (
		<section id="comment" aria-labelledby="comment-title" className="py-14 sm:py-16">
			<div className="mx-auto max-w-7xl px-6 sm:px-10">
				<div className="mx-auto max-w-2xl text-center">
					<span className="bg-card inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium">
						<IconSparkles className="text-warning size-3.5" /> Comment ça marche
					</span>
					<h2 id="comment-title" className="mt-5 text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
						Prêt à recevoir vos patients <span className={accent}>en trois étapes</span>
					</h2>
					<p className="text-muted-foreground mx-auto mt-2 max-w-xl text-base leading-relaxed sm:text-lg">
						Pas d’installation, pas de serveur au cabinet. Vous commencez avec {TRIAL_DAYS} jours d’essai gratuit.
					</p>
				</div>

				<ol className="relative mt-14 grid gap-5 md:grid-cols-3">
					{/* The dashed line joining the three numbers. */}
					<span
						aria-hidden
						className="absolute start-[16.66%] end-[16.66%] top-4 hidden border-t border-dashed border-current/20 md:block"
					/>
					{STEPS.map(({ title, text, drawing: Drawing }, i) => (
						<li key={title} className="relative flex flex-col">
							<span className="bg-background text-primary relative z-10 mx-auto grid size-8 place-items-center rounded-full border text-xs font-semibold tabular-nums">
								{String(i + 1).padStart(2, "0")}
							</span>
							<div className="group hover:border-primary/40 mt-5 flex flex-1 flex-col rounded-xl border bg-white p-3 transition-colors">
								<Drawing />
								<div className="px-3 pt-5 pb-4">
									<h3 className="group-hover:text-primary text-lg font-semibold tracking-tight transition-colors">{title}</h3>
									<p className="text-muted-foreground mt-1.5 text-[15px] leading-relaxed">{text}</p>
								</div>
							</div>
						</li>
					))}
				</ol>

				<ul className="mt-5 grid overflow-hidden rounded-xl border bg-white sm:grid-cols-2 lg:grid-cols-4">
					{REASSURANCES.map(({ icon: Icon, title, text }) => (
						<li
							key={title}
							className="group flex items-start gap-3.5 border-b p-5 transition-colors last:border-b-0 hover:bg-gray-50 sm:nth-[odd]:border-e sm:nth-last-[-n+2]:border-b-0 lg:border-e lg:border-b-0 lg:last:border-e-0"
						>
							<span className="bg-primary/8 text-primary ring-primary/10 group-hover:bg-primary group-hover:text-primary-foreground grid size-10 shrink-0 place-items-center rounded-xl ring-1 transition-colors">
								<Icon className="size-[18px]" />
							</span>
							<span>
								<span className="block text-[15px] font-semibold">{title}</span>
								<span className="text-muted-foreground mt-0.5 block text-sm leading-snug">{text}</span>
							</span>
						</li>
					))}
				</ul>

				<div className="mt-10 flex flex-wrap items-center justify-center gap-x-7 gap-y-4">
					<a
						href={demoHref}
						className="btn-3d bg-primary text-primary-foreground flex h-11 items-center px-7 text-[15px] font-semibold"
					>
						Essayer {TRIAL_DAYS} jours gratuitement
					</a>
					<a href="/contact" className="btn-line flex h-11 items-center gap-2 px-6 text-[15px] font-semibold">
						Poser une question <IconArrowRight className="size-4" />
					</a>
				</div>
			</div>
		</section>
	);
}
