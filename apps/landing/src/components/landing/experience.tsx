"use client";

import { animate, motion, useInView, useReducedMotion } from "motion/react";
import { type ComponentType, useEffect, useRef, useState } from "react";
import {
	IconArrowRight,
	IconCalendar,
	IconChart,
	IconClock,
	IconHealth,
	IconLayers,
	IconMoney,
	IconSearch,
	IconSettings,
	IconUserCheck,
	IconUsers,
} from "@/components/icons";
import { cn } from "@/lib/utils";

/*
 * « Une meilleure expérience »: two rows that alternate text and a picture
 * of the app. First, a short pitch with three points that open one at a
 * time (a plum bar marks the open one) beside the dashboard, cropped at the
 * frame's edge. Then the activity card with a second card over its corner,
 * beside a pitch for the modern tools. Sample figures only; borders, no
 * shadows.
 */

const accent = "text-primary font-serif font-normal tracking-normal italic";
const MORE = "#modules";

const POINTS = [
	{
		title: "Un agenda partagé",
		text: "Seul ou à plusieurs médecins, l’agenda garde la secrétaire et le médecin sur la même page, du rendez-vous à l’encaissement.",
	},
	{
		title: "Du temps gagné chaque jour",
		text: "Ordonnances, reçus et dossiers se remplissent en quelques clics, sans rien ressaisir d’une visite à l’autre.",
	},
	{
		title: "Le travail à deux, simplement",
		text: "Chacun a son espace et ses droits, avec les mêmes informations en temps réel : arrivées, consultations et paiements.",
	},
];

function More() {
	return (
		<a href={MORE} className="group text-primary inline-flex items-center gap-2 text-[15px] font-semibold">
			En savoir plus
			<IconArrowRight className="size-4 transition group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
		</a>
	);
}

export function Experience() {
	const [open, setOpen] = useState(0);

	return (
		<section id="experience" aria-labelledby="experience-title" className="py-14 sm:py-16">
			<div className="mx-auto max-w-7xl px-6 sm:px-10">
				<div className="mx-auto max-w-2xl text-center">
					<h2 id="experience-title" className="text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
						Une meilleure façon de <span className={accent}>gérer votre cabinet</span>
					</h2>
					<p className="text-muted-foreground mx-auto mt-2 max-w-lg text-base leading-relaxed sm:text-lg">
						Le logiciel pensé pour les cabinets marocains, du premier rendez-vous au dernier reçu.
					</p>
				</div>

				{/* Row 1: pitch and points, the dashboard on the right. */}
				<div className="mt-16 grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
					<div>
						<h3 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">Le seul logiciel dont votre cabinet a besoin.</h3>
						<p className="text-muted-foreground mt-4 max-w-lg text-[15px] leading-relaxed sm:text-base">
							Agenda, dossiers, ordonnances et caisse au même endroit, pour que vous passiez votre temps avec vos patients.
						</p>

						<ul className="mt-10 grid gap-2">
							{POINTS.map((p, i) => {
								const on = i === open;
								return (
									<li key={p.title} className={cn("border-s-[3px] ps-5 transition-colors", on ? "border-primary" : "border-gray-100")}>
										<button
											type="button"
											aria-expanded={on}
											aria-controls={`experience-point-${i}`}
											onClick={() => setOpen(i)}
											className={cn("py-2 text-start text-xl font-semibold tracking-tight transition-colors", !on && "text-muted-foreground hover:text-foreground")}
										>
											{p.title}
										</button>
										{on && (
											<div id={`experience-point-${i}`} className="animate-in fade-in pb-3">
												<p className="text-muted-foreground max-w-md text-[15px] leading-relaxed">{p.text}</p>
												<div className="mt-4">
													<More />
												</div>
											</div>
										)}
									</li>
								);
							})}
						</ul>
					</div>

					<DashboardMock />
				</div>

				{/* Row 2: the activity card on the left, the pitch on the right. */}
				<div className="mt-24 grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
					<div className="lg:order-2">
						<h3 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">Des outils modernes, assistant IA compris</h3>
						<p className="text-muted-foreground mt-4 max-w-lg text-[15px] leading-relaxed sm:text-base">
							Suivez l’activité du cabinet en un coup d’œil, et posez vos questions sur l’agenda ou la caisse à l’assistant, en français comme en arabe.
						</p>
						<div className="mt-8">
							<More />
						</div>
					</div>

					<ActivityMock />
				</div>
			</div>
		</section>
	);
}

/* ——— Drawings ——— */

const NAV: { label: string; icon: ComponentType<{ className?: string }> }[] = [
	{ label: "Tableau de bord", icon: IconLayers },
	{ label: "Agenda", icon: IconCalendar },
	{ label: "Patients", icon: IconUsers },
	{ label: "Salle d’attente", icon: IconClock },
	{ label: "Caisse", icon: IconMoney },
	{ label: "Statistiques", icon: IconChart },
	{ label: "Paramètres", icon: IconSettings },
];

/** The dashboard, wider than its frame so it is cropped on the right and at the bottom. */
function DashboardMock() {
	const bars = [38, 52, 44, 60, 48, 92, 56];
	return (
		<div aria-hidden className="h-[26rem] overflow-hidden rounded-2xl bg-gray-100/70 ps-6 pt-8 sm:ps-10 sm:pt-10">
			<div className="flex w-[38rem] rounded-ss-xl border-s border-t bg-white">
				<aside className="w-40 shrink-0 border-e p-4">
					<p className="flex items-center gap-2 font-semibold">
						<span className="bg-primary text-primary-foreground grid size-7 place-items-center rounded-lg text-sm">C</span>
						Cabinova
					</p>
					<ul className="mt-6 grid gap-1 text-[11px]">
						{NAV.map(({ label, icon: Icon }, i) => (
							<li key={label} className={cn("flex items-center gap-2 rounded-lg px-2.5 py-2", i === 0 ? "bg-accent text-primary font-semibold" : "text-muted-foreground")}>
								<Icon className="size-3.5" />
								{label}
							</li>
						))}
					</ul>
				</aside>

				<div className="min-w-0 flex-1 p-4">
					<p className="text-muted-foreground flex items-center gap-2 rounded-lg border px-3 py-2 text-[11px]">
						<IconSearch className="size-3.5" /> Rechercher un patient (Ctrl+K)
					</p>

					<div className="mt-4 rounded-xl border p-4">
						<p className="text-sm font-semibold">Recettes</p>
						<p className="text-muted-foreground text-[10px]">Cette semaine</p>
						<div className="mt-3 flex items-end gap-6">
							<div>
								<p className="text-2xl font-semibold tracking-tight tabular-nums">18 450 MAD</p>
								<span className="mt-1 inline-block rounded-md bg-[color-mix(in_oklab,var(--success)_12%,white)] px-1.5 text-[10px] font-semibold text-[var(--success)]">+4,2 %</span>
							</div>
							<div className="flex h-20 items-end gap-1">
								{bars.map((b, i) => (
									<span key={i} className={cn("w-3 rounded-sm", i === 5 ? "bg-primary" : "bg-accent")} style={{ height: `${b}%` }} />
								))}
							</div>
						</div>
						<div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border p-3">
							{[
								{ label: "Encaissé", value: "15 900", tone: "var(--warning)", w: "70%" },
								{ label: "Reste dû", value: "2 550", tone: "var(--success)", w: "45%" },
								{ label: "Charges", value: "4 200", tone: "var(--destructive, #e5484d)", w: "25%" },
							].map((s) => (
								<div key={s.label}>
									<p className="text-muted-foreground text-[10px]">{s.label}</p>
									<p className="mt-1 text-sm font-semibold tabular-nums">{s.value}</p>
									<span className="mt-2 block h-0.5 rounded-full bg-gray-100">
										<span className="block h-full rounded-full" style={{ width: s.w, background: s.tone }} />
									</span>
								</div>
							))}
						</div>
					</div>

					<div className="mt-4 rounded-xl border">
						<p className="flex items-center justify-between border-b px-4 py-2.5 text-sm font-semibold">
							Rendez-vous du jour
							<span className="text-muted-foreground rounded-md border px-2 py-0.5 text-[10px] font-normal">Mardi 22 déc.</span>
						</p>
						{[
							["10:30", "Salma Amrani", "Consultation"],
							["11:00", "Omar Bennani", "Contrôle"],
						].map(([h, n, m]) => (
							<p key={h} className="flex items-center gap-3 border-b px-4 py-2 text-[11px] last:border-b-0">
								<span className="text-muted-foreground tabular-nums">{h}</span>
								<span className="font-medium">{n}</span>
								<span className="text-muted-foreground ms-auto">{m}</span>
							</p>
						))}
					</div>
				</div>
			</div>
		</div>
	);
}

const EASE = [0.22, 1, 0.36, 1] as const;

/** A number that counts up from 0 once `run` turns true; French thousands spacing. */
function Count({ to, run, duration = 1.6, delay = 0 }: { to: number; run: boolean; duration?: number; delay?: number }) {
	const reduce = useReducedMotion();
	const [n, setN] = useState(reduce ? to : 0);
	useEffect(() => {
		if (!run || reduce) return;
		const c = animate(0, to, { duration, delay, ease: EASE, onUpdate: (v) => setN(Math.round(v)) });
		return () => c.stop();
	}, [run, reduce, to, duration, delay]);
	return <>{n.toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")}</>;
}

/** A thin ring that draws itself to `value` percent, the figure counting along. */
function Gauge({ value, run }: { value: number; run: boolean }) {
	const reduce = useReducedMotion();
	return (
		<div className="relative size-32 shrink-0 sm:size-36">
			<svg viewBox="0 0 128 128" className="size-full -rotate-90">
				<circle cx="64" cy="64" r="56" fill="none" stroke="var(--color-gray-100, #f3f4f6)" strokeWidth="7" />
				<motion.circle
					cx="64"
					cy="64"
					r="56"
					fill="none"
					stroke="var(--brand)"
					strokeWidth="7"
					strokeLinecap="round"
					initial={{ pathLength: reduce ? value / 100 : 0 }}
					animate={run ? { pathLength: value / 100 } : undefined}
					transition={{ duration: 1.8, delay: 0.25, ease: EASE }}
				/>
			</svg>
			<div className="absolute inset-0 grid place-content-center text-center">
				<span className="text-3xl font-semibold tracking-tight tabular-nums">
					<Count to={value} run={run} duration={1.8} delay={0.25} />
					<span className="text-muted-foreground text-base font-medium">%</span>
				</span>
				<span className="text-muted-foreground mt-0.5 text-[11px]">Présence</span>
			</div>
		</div>
	);
}

const LINE = "M2 38 C12 34 16 30 26 31 S40 22 50 23 S64 14 74 12 S88 6 94 4";

/**
 * The week's activity, with a patients card over its bottom-right corner.
 * When it comes into view the figures count up, the ring and the sparkline
 * draw themselves, the small cells rise in turn and the patients card glides
 * in, then keeps a slow float with a soft pulse on the latest point.
 */
function ActivityMock() {
	const ref = useRef<HTMLDivElement>(null);
	const run = useInView(ref, { once: true, amount: 0.35 });
	const reduce = useReducedMotion();
	const rise = (delay: number) =>
		reduce ? {} : { initial: { opacity: 0, y: 12 }, animate: run ? { opacity: 1, y: 0 } : undefined, transition: { duration: 0.7, delay, ease: EASE } };

	return (
		<div ref={ref} aria-hidden className="relative pb-20 lg:order-1">
			<div className="rounded-2xl bg-gray-100/70 p-4 sm:p-8">
				<div className="rounded-xl border bg-white p-5 sm:p-7">
					<div className="flex items-center justify-between gap-3">
						<p className="text-[15px] font-semibold">Activité du cabinet</p>
						<span className="text-muted-foreground flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium">
							<span className="relative flex size-1.5">
								{!reduce && <span className="bg-success absolute inline-flex size-full animate-ping rounded-full opacity-60 [animation-duration:2s]" />}
								<span className="bg-success relative inline-flex size-1.5 rounded-full" />
							</span>
							7 derniers jours
						</span>
					</div>

					<div className="mt-6 flex items-center justify-between gap-6">
						<div>
							<p className="text-muted-foreground text-xs">Visites</p>
							<p className="mt-1 flex items-baseline gap-2">
								<span className="text-4xl font-semibold tracking-tight tabular-nums">
									<Count to={164} run={run} />
								</span>
								<motion.span
									{...(reduce ? {} : { initial: { opacity: 0, scale: 0.8 }, animate: run ? { opacity: 1, scale: 1 } : undefined, transition: { type: "spring", stiffness: 300, damping: 18, delay: 1.3 } })}
									className="rounded-full bg-[color-mix(in_oklab,var(--success)_10%,white)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]"
								>
									+12 %
								</motion.span>
							</p>
						</div>
						<Gauge value={85} run={run} />
					</div>

					<dl className="mt-5 grid grid-cols-3 divide-x rounded-lg border">
						{[
							{ icon: IconUserCheck, label: "Nouveaux", value: 42, unit: "" },
							{ icon: IconHealth, label: "Consultations", value: 128, unit: "" },
							{ icon: IconClock, label: "Durée moy.", value: 20, unit: " min" },
						].map(({ icon: Icon, label, value, unit }, k) => (
							<motion.div key={label} {...rise(0.5 + k * 0.12)} className="flex flex-col gap-1.5 px-3 py-3 sm:px-4">
								<dt className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
									<Icon className="text-primary size-3.5 shrink-0" />
									<span className="truncate">{label}</span>
								</dt>
								<dd className="text-sm font-semibold tabular-nums">
									<Count to={value} run={run} delay={0.5 + k * 0.12} />
									{unit}
								</dd>
							</motion.div>
						))}
					</dl>
				</div>
			</div>

			<motion.div
				className="absolute end-0 bottom-10 w-64 sm:-end-6"
				{...(reduce ? {} : { initial: { opacity: 0, y: 32, x: 16 }, animate: run ? { opacity: 1, y: 0, x: 0 } : undefined, transition: { duration: 0.9, delay: 0.7, ease: EASE } })}
			>
				<motion.div
					className="rounded-xl border bg-white p-5"
					animate={reduce || !run ? undefined : { y: [0, -6, 0] }}
					transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1.8 }}
				>
					<p className="text-muted-foreground text-xs">Patients du cabinet</p>
					<div className="mt-1.5 flex items-end justify-between gap-3">
						<div>
							<p className="text-2xl font-semibold tracking-tight tabular-nums">
								<Count to={2542} run={run} duration={2} delay={0.8} />
							</p>
							<p className="mt-1 text-[11px]">
								<span className="font-semibold text-[var(--success)]">+6 %</span> <span className="text-muted-foreground">ce mois</span>
							</p>
						</div>
						<svg viewBox="0 0 96 44" className="h-11 w-24 overflow-visible">
							<defs>
								<linearGradient id="patients-fill" x1="0" x2="0" y1="0" y2="1">
									<stop offset="0" stopColor="var(--brand)" stopOpacity="0.16" />
									<stop offset="1" stopColor="var(--brand)" stopOpacity="0" />
								</linearGradient>
							</defs>
							<motion.path
								d={`${LINE} L94 44 L2 44 Z`}
								fill="url(#patients-fill)"
								initial={{ opacity: reduce ? 1 : 0 }}
								animate={run ? { opacity: 1 } : undefined}
								transition={{ duration: 0.8, delay: 2 }}
							/>
							<motion.path
								d={LINE}
								fill="none"
								stroke="var(--brand)"
								strokeWidth="2"
								strokeLinecap="round"
								initial={{ pathLength: reduce ? 1 : 0 }}
								animate={run ? { pathLength: 1 } : undefined}
								transition={{ duration: 1.4, delay: 0.9, ease: EASE }}
							/>
							{!reduce && run && (
								<motion.circle
									cx="94"
									cy="4"
									r="3.5"
									fill="var(--brand)"
									initial={{ r: 3.5, opacity: 0.35 }}
									animate={{ r: 10, opacity: 0 }}
									transition={{ duration: 2, repeat: Infinity, delay: 2.3, ease: "easeOut" }}
								/>
							)}
							<motion.circle
								cx="94"
								cy="4"
								r="3.5"
								fill="var(--brand)"
								stroke="#fff"
								strokeWidth="2"
								initial={{ r: reduce ? 3.5 : 0 }}
								animate={run ? { r: 3.5 } : undefined}
								transition={{ type: "spring", stiffness: 400, damping: 15, delay: 2.2 }}
							/>
						</svg>
					</div>
				</motion.div>
			</motion.div>
		</div>
	);
}
