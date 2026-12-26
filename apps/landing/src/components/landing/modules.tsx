"use client";

import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { type ReactNode, type RefObject, useEffect, useId, useRef, useState } from "react";
import { IconHealth, IconLayers, IconSparkles, IconUsers } from "@/components/icons";
import { cn } from "@/lib/utils";

/*
 * « Fonctionnalités »: every part of the app, in three tabs: what the whole
 * cabinet shares, the doctor's side and the secretary's side. Each tab shows
 * six cards with a small picture (sample names and figures only) and lists
 * a few more below. Ported from the Dirassa Pro site; no shadows.
 *
 * The pictures come alive once on screen, like the « Pourquoi Cabinova »
 * drawings: rows slide in and a highlight walks through them, bars grow and
 * answer the pointer, the curve draws itself, switches flip on (and can be
 * clicked), and messages arrive one by one. With reduced motion they stay still.
 */

const EASE = [0.22, 1, 0.36, 1] as const;

/** Whether the element has come on screen (once), and whether to skip motion. */
function useSeen<T extends Element>(): [RefObject<T | null>, boolean, boolean] {
	const ref = useRef<T>(null);
	const seen = useInView(ref, { once: true, amount: 0.35 });
	const reduce = !!useReducedMotion();
	return [ref, seen || reduce, reduce];
}

/** Counts 0, 1, 2… every `ms` while on screen; stays at -1 with reduced motion. */
function useTicker<T extends Element>(ms: number, delay = 0): [RefObject<T | null>, number] {
	const ref = useRef<T>(null);
	const inView = useInView(ref, { amount: 0.4 });
	const reduce = useReducedMotion();
	const [tick, setTick] = useState(-1);
	useEffect(() => {
		if (!inView || reduce) return;
		let id: ReturnType<typeof setInterval>;
		const t = setTimeout(() => {
			setTick((n) => n + 1);
			id = setInterval(() => setTick((n) => n + 1), ms);
		}, delay);
		return () => {
			clearTimeout(t);
			clearInterval(id);
		};
	}, [inView, reduce, ms, delay]);
	return [ref, tick];
}

/* ——— Small pictures, drawn in HTML/SVG ——— */

function Frame({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
	return (
		<div
			aria-hidden
			className="h-68 rounded-xl bg-gray-100/80 p-3 transition-colors duration-500 group-hover:bg-[color-mix(in_oklab,var(--brand)_9%,white)] sm:p-4"
		>
			<div className="h-full overflow-hidden rounded-lg bg-white p-4 transition-transform duration-500 ease-out group-hover:-translate-y-0.5 sm:p-5">
				<div className="flex items-start justify-between gap-3">
					<div>
						<p className="text-[15px] font-semibold">{title}</p>
						{sub && <p className="text-muted-foreground mt-0.5 text-xs">{sub}</p>}
					</div>
					<span className="text-muted-foreground group-hover:text-primary leading-none tracking-widest transition-colors">···</span>
				</div>
				<div className="mt-4">{children}</div>
			</div>
		</div>
	);
}

const TONE = {
	brand: "bg-accent text-primary",
	green: "bg-[color-mix(in_oklab,var(--success)_12%,white)] text-[var(--success)]",
	yellow: "bg-[color-mix(in_oklab,var(--warning)_28%,white)] text-[var(--warning-strong)]",
	blue: "bg-[color-mix(in_oklab,var(--info)_12%,white)] text-[var(--info)]",
} as const;
type Tone = keyof typeof TONE;

function initials(text: string) {
	return text
		.split(" ")
		.filter((w) => /\p{Lu}/u.test(w[0] ?? ""))
		.map((w) => w[0])
		.slice(0, 2)
		.join("");
}

/** Rows that slide in, then a soft highlight walks from one row to the next. */
function Rows({ rows }: { rows: { a: string; b: string; tag: string; tone: Tone; mark?: string }[] }) {
	const [ref, seen] = useSeen<HTMLUListElement>();
	const [tickRef, tick] = useTicker<HTMLDivElement>(2200, 1400);
	const id = useId();
	const hi = tick < 0 ? -1 : tick % rows.length;
	return (
		<div ref={tickRef}>
			<ul ref={ref} className="grid gap-1">
				{rows.map((r, i) => (
					<motion.li
						key={r.a}
						className="relative -mx-2 flex items-center gap-3 rounded-lg px-2 py-[5px]"
						initial={false}
						animate={seen ? { opacity: 1, x: 0 } : { opacity: 0, x: -14 }}
						transition={{ duration: 0.55, delay: 0.12 * i, ease: EASE }}
					>
						{hi === i && (
							<motion.span
								layoutId={`${id}-hi`}
								className="absolute inset-0 rounded-lg bg-[color-mix(in_oklab,var(--brand)_6%,white)]"
								transition={{ type: "spring", stiffness: 260, damping: 30 }}
							/>
						)}
						<motion.span
							className="bg-accent text-primary relative grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-semibold tabular-nums"
							animate={{ scale: hi === i ? 1.08 : 1 }}
							transition={{ type: "spring", stiffness: 300, damping: 18 }}
						>
							{r.mark ?? initials(r.a)}
						</motion.span>
						<span className="relative min-w-0 flex-1">
							<span className="block truncate text-[13px] font-medium">{r.a}</span>
							<span className="text-muted-foreground block truncate text-[11px]">{r.b}</span>
						</span>
						<motion.span
							className={cn("relative shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold", TONE[r.tone])}
							initial={false}
							animate={seen ? { scale: 1, opacity: 1 } : { scale: 0.6, opacity: 0 }}
							transition={{ type: "spring", stiffness: 380, damping: 20, delay: 0.35 + 0.12 * i }}
						>
							{r.tag}
						</motion.span>
					</motion.li>
				))}
			</ul>
		</div>
	);
}

/** A curve that draws itself, with its area fading in and a pulsing peak. */
function Line({ value, delta, points, labels, peak }: { value: string; delta: string; points: number[]; labels: string[]; peak: number }) {
	const [ref, seen, still] = useSeen<HTMLDivElement>();
	const fill = useId();
	const w = 300;
	const h = 64;
	const max = Math.max(...points);
	const min = Math.min(...points);
	const xy = points.map((p, i) => [(i / (points.length - 1)) * w, h - 8 - ((p - min) / (max - min || 1)) * (h - 20)] as const);
	const d = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
	const [px, py] = xy[peak];
	return (
		<div ref={ref}>
			<p className="flex items-center gap-2">
				<span className="text-2xl font-semibold tracking-tight">{value}</span>
				<motion.span
					className="rounded-full bg-[var(--success)] px-2 py-0.5 text-[11px] font-semibold text-white"
					initial={false}
					animate={seen ? { scale: 1, opacity: 1 } : { scale: 0.5, opacity: 0 }}
					transition={{ type: "spring", stiffness: 380, damping: 18, delay: 1.1 }}
				>
					{delta}
				</motion.span>
			</p>
			<svg viewBox={`0 0 ${w} ${h}`} className="mt-3 w-full overflow-visible">
				<defs>
					<linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
						<stop offset="0" stopColor="var(--brand)" stopOpacity="0.18" />
						<stop offset="1" stopColor="var(--brand)" stopOpacity="0" />
					</linearGradient>
				</defs>
				<motion.rect
					x={px - 12}
					y={py}
					width={24}
					height={h - py}
					rx={6}
					fill="var(--brand)"
					fillOpacity="0.1"
					initial={false}
					animate={{ opacity: seen ? 1 : 0 }}
					transition={{ duration: 0.5, delay: 1.2 }}
				/>
				<motion.path
					d={`${d} L${w} ${h} L0 ${h}Z`}
					fill={`url(#${fill})`}
					initial={false}
					animate={{ opacity: seen ? 1 : 0 }}
					transition={{ duration: 0.8, delay: 0.7 }}
				/>
				<motion.path
					d={d}
					fill="none"
					stroke="var(--brand)"
					strokeWidth="2.2"
					strokeLinejoin="round"
					strokeLinecap="round"
					initial={false}
					animate={{ pathLength: seen ? 1 : 0 }}
					transition={{ duration: 1.3, ease: EASE }}
				/>
				{!still && seen && (
					<motion.circle
						cx={px}
						cy={py}
						fill="var(--brand)"
						initial={{ r: 4.5, opacity: 0.35 }}
						animate={{ r: 13, opacity: 0 }}
						transition={{ duration: 1.8, repeat: Infinity, delay: 1.4, ease: "easeOut" }}
					/>
				)}
				<motion.circle
					cx={px}
					cy={py}
					fill="var(--brand)"
					stroke="#fff"
					strokeWidth="2"
					initial={false}
					animate={{ r: seen ? 4.5 : 0 }}
					transition={{ type: "spring", stiffness: 380, damping: 16, delay: 1.2 }}
				/>
			</svg>
			<div className="text-muted-foreground mt-2 flex justify-between text-[10px]">
				{labels.map((l) => (
					<span key={l}>{l}</span>
				))}
			</div>
		</div>
	);
}

/** Bars that grow in turn; pointing at one lights it up and shows its figure. */
function Bars({ values, labels, unit }: { values: number[]; labels: string[]; unit: string }) {
	const [ref, seen] = useSeen<HTMLDivElement>();
	const [hover, setHover] = useState<number | null>(null);
	const last = values.length - 1;
	const on = hover ?? last;
	const max = Math.max(...values);
	return (
		<div ref={ref} onPointerLeave={() => setHover(null)}>
			<div className="flex h-28 items-end gap-2">
				{values.map((v, i) => (
					<div
						key={labels[i]}
						className="flex h-full flex-1 cursor-default flex-col items-center justify-end gap-1"
						onPointerEnter={() => setHover(i)}
					>
						<AnimatePresence>
							{i === on && seen && (
								<motion.span
									className="text-primary text-[10px] font-semibold tabular-nums"
									initial={{ opacity: 0, y: 4 }}
									animate={{ opacity: 1, y: 0 }}
									exit={{ opacity: 0, y: 4 }}
									transition={{ duration: 0.2 }}
								>
									{v + unit}
								</motion.span>
							)}
						</AnimatePresence>
						<motion.div
							className={cn(
								"w-full rounded-t-[4px] transition-colors duration-300",
								i === on ? "bg-[var(--brand)]" : "bg-[color-mix(in_oklab,var(--brand)_16%,white)]",
							)}
							initial={false}
							animate={{ height: seen ? `${(v / max) * 100}%` : "0%" }}
							transition={{ duration: 0.8, delay: 0.08 * i, ease: EASE }}
						/>
					</div>
				))}
			</div>
			<div className="text-muted-foreground mt-1.5 flex gap-2 text-[10px]">
				{labels.map((l, i) => (
					<span key={l} className={cn("flex-1 text-center transition-colors", i === on && "text-foreground font-medium")}>
						{l}
					</span>
				))}
			</div>
		</div>
	);
}

/** Horizontal bars that fill up with a label and a figure. */
function Progress({ rows }: { rows: { label: string; value: number; note: string }[] }) {
	const [ref, seen] = useSeen<HTMLUListElement>();
	return (
		<ul ref={ref} className="grid gap-3.5">
			{rows.map((r, i) => (
				<li key={r.label}>
					<div className="flex items-center justify-between text-[12px]">
						<span className="font-medium">{r.label}</span>
						<motion.span
							className="text-muted-foreground tabular-nums"
							initial={false}
							animate={{ opacity: seen ? 1 : 0 }}
							transition={{ delay: 0.6 + 0.15 * i }}
						>
							{r.note}
						</motion.span>
					</div>
					<div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-100">
						<motion.div
							className="h-full rounded-full bg-[var(--brand)]"
							style={{ opacity: 0.45 + r.value / 180 }}
							initial={false}
							animate={{ width: seen ? `${r.value}%` : "0%" }}
							transition={{ duration: 1, delay: 0.15 * i, ease: EASE }}
						/>
					</div>
				</li>
			))}
		</ul>
	);
}

/** Switches that flip on in turn once on screen; each can be clicked. */
function Toggles({ rows }: { rows: { label: string; on: boolean }[] }) {
	const [ref, seen, still] = useSeen<HTMLUListElement>();
	// null: not flipped yet (off while waiting, or as set with reduced motion).
	const [flips, setState] = useState<(boolean | null)[]>(() => rows.map(() => null));
	const state = rows.map((r, i) => flips[i] ?? (still ? r.on : false));
	useEffect(() => {
		if (!seen || still) return;
		const timers = rows.map((r, i) => setTimeout(() => setState((s) => s.map((v, k) => (k === i ? r.on : v))), 350 + 260 * i));
		return () => timers.forEach(clearTimeout);
	}, [seen, still, rows]);
	return (
		<ul ref={ref} className="grid gap-2.5">
			{rows.map((r, i) => (
				<li key={r.label} className="flex items-center justify-between gap-3 text-[13px]">
					<span className="font-medium">{r.label}</span>
					<button
						type="button"
						tabIndex={-1}
						onClick={() => setState(() => state.map((v, k) => (k === i ? !v : v)))}
						className={cn("relative h-5 w-9 cursor-pointer rounded-full transition-colors duration-300", state[i] ? "bg-[var(--brand)]" : "bg-gray-200")}
					>
						<motion.span
							className="absolute top-0.5 start-0.5 size-4 rounded-full bg-white"
							animate={{ x: state[i] ? 16 : 0 }}
							transition={{ type: "spring", stiffness: 500, damping: 30 }}
						/>
					</button>
				</li>
			))}
		</ul>
	);
}

/**
 * A short conversation playing out: `me` messages on the right in the brand
 * colour, the others after a moment of « typing »; `ar` ones right-to-left in
 * Arabic. It starts over after a pause.
 */
function Chat({ lines }: { lines: { text: string; me?: boolean; ar?: boolean }[] }) {
	const ref = useRef<HTMLDivElement>(null);
	const inView = useInView(ref, { amount: 0.4 });
	const reduce = useReducedMotion();
	const [step, setShown] = useState(0);
	const [typing, setTyping] = useState(false);
	const shown = reduce ? lines.length : step;
	useEffect(() => {
		if (reduce || !inView) return;
		let t: ReturnType<typeof setTimeout>;
		if (shown >= lines.length) {
			t = setTimeout(() => setShown(0), 4200);
		} else if (!lines[shown].me && !typing) {
			t = setTimeout(() => setTyping(true), shown === 0 ? 300 : 500);
		} else if (typing) {
			t = setTimeout(() => {
				setTyping(false);
				setShown((n) => n + 1);
			}, 1100);
		} else {
			t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 300 : 900);
		}
		return () => clearTimeout(t);
	}, [inView, reduce, shown, typing, lines]);

	return (
		<div ref={ref} className="grid gap-2.5 text-[12px]">
			<AnimatePresence initial={false}>
				{lines.slice(0, shown).map((l) => (
					<motion.p
						key={l.text}
						layout
						dir={l.ar ? "rtl" : undefined}
						initial={{ opacity: 0, y: 10, scale: 0.96 }}
						animate={{ opacity: 1, y: 0, scale: 1 }}
						exit={{ opacity: 0, transition: { duration: 0.2 } }}
						transition={{ duration: 0.4, ease: EASE }}
						className={cn(
							"w-fit max-w-[85%] rounded-2xl px-3 py-2",
							l.me ? "ms-auto origin-bottom-right rounded-se-md bg-[var(--brand)] text-white" : "origin-bottom-left rounded-ss-md bg-gray-100",
						)}
					>
						{l.text}
					</motion.p>
				))}
				{typing && (
					<motion.span
						key="typing"
						layout
						initial={{ opacity: 0, scale: 0.9 }}
						animate={{ opacity: 1, scale: 1 }}
						exit={{ opacity: 0, scale: 0.9 }}
						className="flex w-fit items-center gap-1 rounded-2xl rounded-ss-md bg-gray-100 px-3 py-2.5"
					>
						{[0, 1, 2].map((k) => (
							<motion.span
								key={k}
								className="size-1.5 rounded-full bg-gray-400"
								animate={{ y: [0, -3, 0], opacity: [0.5, 1, 0.5] }}
								transition={{ duration: 0.8, repeat: Infinity, delay: k * 0.15 }}
							/>
						))}
					</motion.span>
				)}
			</AnimatePresence>
		</div>
	);
}

/** A week of the agenda: each block is a patient's appointment, popping in day by day. */
function Agenda() {
	const [ref, seen] = useSeen<HTMLDivElement>();
	const slots = [
		{ day: 0, start: 0, len: 1, label: "Amrani", tone: "brand" },
		{ day: 0, start: 1, len: 2, label: "Bennani", tone: "blue" },
		{ day: 1, start: 0, len: 2, label: "Alaoui", tone: "green" },
		{ day: 2, start: 1, len: 1, label: "Tazi", tone: "yellow" },
		{ day: 3, start: 0, len: 1, label: "Fassi", tone: "brand" },
		{ day: 3, start: 2, len: 1, label: "Idrissi", tone: "green" },
		{ day: 4, start: 1, len: 2, label: "Kettani", tone: "blue" },
	] as const;
	return (
		<div ref={ref}>
			<div className="text-muted-foreground grid grid-cols-5 gap-1.5 text-center text-[10px]">
				{["Lun", "Mar", "Mer", "Jeu", "Ven"].map((d) => (
					<span key={d}>{d}</span>
				))}
			</div>
			<div className="mt-1.5 grid h-32 grid-cols-5 grid-rows-3 gap-1.5">
				{slots.map((s, i) => (
					<motion.span
						key={`${s.day}-${s.start}`}
						className={cn("grid cursor-default place-items-center rounded-lg text-[10px] font-semibold", TONE[s.tone])}
						style={{ gridColumn: s.day + 1, gridRow: `${s.start + 1} / span ${s.len}` }}
						initial={false}
						animate={seen ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.7 }}
						whileHover={{ scale: 1.06 }}
						transition={{ type: "spring", stiffness: 320, damping: 20, delay: seen ? 0.09 * i : 0 }}
					>
						{s.label}
					</motion.span>
				))}
			</div>
		</div>
	);
}

/* ——— Content ——— */

type Card = { title: string; text: string; picture: ReactNode };
type Tab = { value: string; label: string; icon: typeof IconLayers; cards: Card[]; more: string[] };

const MONTHS = ["Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];

const TABS: Tab[] = [
	{
		value: "general",
		label: "Fonctionnalités générales",
		icon: IconLayers,
		cards: [
			{
				title: "Rien n’est oublié avec les notifications",
				text: "Une arrivée en salle d’attente, un paiement en retard, une charge à régler : tout remonte au bon moment.",
				picture: (
					<Frame title="Notifications" sub="Aujourd’hui">
						<Rows
							rows={[
								{ a: "Salma Amrani", b: "Arrivée en salle d’attente", tag: "Salle", tone: "brand" },
								{ a: "Omar Bennani", b: "Contrôle du 10 déc. impayé", tag: "Retard", tone: "yellow" },
								{ a: "Loyer du cabinet", b: "Échéance le 5", tag: "Charge", tone: "blue" },
							]}
						/>
					</Frame>
				),
			},
			{
				title: "Charges et comptabilité sous contrôle",
				text: "Loyer, salaires, CNSS : les charges récurrentes s’enregistrent une fois, et la comptabilité suit visite par visite.",
				picture: (
					<Frame title="Charges du mois" sub="Juin – Déc">
						<Bars values={[21, 19, 18, 22, 20, 23, 24]} labels={MONTHS} unit="k" />
					</Frame>
				),
			},
			{
				title: "Une équipe, des permissions précises",
				text: "Médecins et secrétaires : chacun voit et fait uniquement ce que le médecin responsable lui autorise.",
				picture: (
					<Frame title="Permissions · Secrétaire">
						<Toggles
							rows={[
								{ label: "Gérer les rendez-vous", on: true },
								{ label: "Encaisser les visites", on: true },
								{ label: "Annuler un paiement", on: false },
								{ label: "Voir les statistiques", on: false },
							]}
						/>
					</Frame>
				),
			},
			{
				title: "Messages et réunions intégrés",
				text: "Le médecin et la secrétaire échangent sans quitter Cabinova, en français comme en arabe.",
				picture: (
					<Frame title="Messages" sub="Cabinet">
						<Chat
							lines={[
								{ text: "Le patient de 11 h est arrivé." },
								{ text: "Merci, faites-le entrer après Mme Amrani.", me: true },
								{ text: "حسنا، سأخبره.", ar: true },
							]}
						/>
					</Frame>
				),
			},
			{
				title: "Un assistant IA pour vos chiffres",
				text: "Posez une question sur l’agenda ou la caisse et obtenez la réponse, sans chercher dans les menus. Jamais de données médicales.",
				picture: (
					<Frame title="Assistant" sub="Lecture seule">
						<Chat
							lines={[
								{ text: "Combien avons-nous encaissé aujourd’hui ?", me: true },
								{ text: "4 850 MAD, et 600 MAD restent à encaisser." },
								{ text: "Qui est en salle d’attente ?", me: true },
							]}
						/>
					</Frame>
				),
			},
			{
				title: "Plusieurs espaces, un seul compte",
				text: "Passez d’un cabinet à l’autre en un clic : chacun garde ses patients, son agenda et sa caisse.",
				picture: (
					<Frame title="Vos espaces">
						<Rows
							rows={[
								{ a: "Cabinet Maarif", b: "Casablanca · 1 240 patients", tag: "Actif", tone: "green" },
								{ a: "Cabinet Agdal", b: "Rabat · 610 patients", tag: "Actif", tone: "green" },
							]}
						/>
					</Frame>
				),
			},
		],
		more: ["Français et arabe", "Absences et congés", "Journal d’activité"],
	},
	{
		value: "medecin",
		label: "Médecin",
		icon: IconHealth,
		cards: [
			{
				title: "Le dossier patient complet",
				text: "Antécédents, consultations, bilans et documents au même endroit, à portée de main pendant la visite.",
				picture: (
					<Frame title="Salma Amrani" sub="Dossier n° 1042">
						<Rows
							rows={[
								{ a: "Antécédents", b: "Asthme, allergie à la pénicilline", tag: "2", tone: "brand" },
								{ a: "Consultations", b: "Dernière le 18 déc.", tag: "14", tone: "brand" },
								{ a: "Bilans", b: "NFS, glycémie à jeun", tag: "Nouveau", tone: "green" },
							]}
						/>
					</Frame>
				),
			},
			{
				title: "Ordonnances à votre en-tête",
				text: "Les médicaments viennent de la base AMMPS ; l’ordonnance s’imprime avec votre en-tête et votre pied de page.",
				picture: (
					<Frame title="Ordonnance" sub="22 déc. 2026">
						<Rows
							rows={[
								{ a: "Amoxicilline 1 g", b: "2 fois par jour · 7 jours", tag: "AMMPS", tone: "brand", mark: "℞" },
								{ a: "Paracétamol 500 mg", b: "Si douleur, 3 fois max.", tag: "AMMPS", tone: "brand", mark: "℞" },
								{ a: "Ventoline", b: "Au besoin", tag: "Favori", tone: "yellow", mark: "℞" },
							]}
						/>
					</Frame>
				),
			},
			{
				title: "La journée en un coup d’œil",
				text: "Qui a été vu, qui est en consultation et qui attend : le médecin suit sa journée sans se lever.",
				picture: (
					<Frame title="Agenda" sub="Mardi 22 déc.">
						<Rows
							rows={[
								{ a: "Omar Bennani", b: "09:00 · Contrôle", tag: "Vu", tone: "green" },
								{ a: "Salma Amrani", b: "10:30 · Consultation", tag: "En cours", tone: "brand" },
								{ a: "Hind Alaoui", b: "Sans rendez-vous", tag: "Attente", tone: "yellow" },
							]}
						/>
					</Frame>
				),
			},
			{
				title: "Statistiques de l’activité",
				text: "Visites, motifs, actes et chiffre d’affaires, mois après mois, pour piloter votre cabinet.",
				picture: (
					<Frame title="Visites" sub="Juin – Déc">
						<Line value="312 visites" delta="+8 %" points={[240, 252, 230, 268, 281, 290, 312]} labels={MONTHS} peak={6} />
					</Frame>
				),
			},
			{
				title: "Bilans et documents",
				text: "Analyses, imagerie et certificats rangés dans le dossier, et retrouvés en un instant.",
				picture: (
					<Frame title="Documents" sub="Salma Amrani">
						<Rows
							rows={[
								{ a: "Bilan sanguin", b: "Reçu le 20 déc.", tag: "PDF", tone: "blue" },
								{ a: "Radio du thorax", b: "Reçue le 12 déc.", tag: "Image", tone: "blue" },
								{ a: "Certificat médical", b: "Rédigé le 10 déc.", tag: "PDF", tone: "blue" },
							]}
						/>
					</Frame>
				),
			},
			{
				title: "Motifs et actes",
				text: "Vos motifs de visite et vos actes avec leurs tarifs, appliqués à chaque encaissement.",
				picture: (
					<Frame title="Visites par motif" sub="Décembre">
						<Progress
							rows={[
								{ label: "Consultation", value: 68, note: "214" },
								{ label: "Contrôle", value: 24, note: "74" },
								{ label: "Actes", value: 8, note: "24" },
							]}
						/>
					</Frame>
				),
			},
		],
		more: ["Antécédents et allergies", "Base des médicaments AMMPS", "Note pour la secrétaire"],
	},
	{
		value: "secretaire",
		label: "Secrétaire",
		icon: IconUsers,
		cards: [
			{
				title: "La salle d’attente en temps réel",
				text: "Les arrivées, l’ordre de passage et les patients sans rendez-vous, partagés avec le médecin.",
				picture: (
					<Frame title="Salle d’attente" sub="3 patients">
						<Rows
							rows={[
								{ a: "Hind Alaoui", b: "Arrivée à 10:12", tag: "Suivante", tone: "brand" },
								{ a: "Karim Tazi", b: "Arrivé à 10:25", tag: "Attente", tone: "yellow" },
								{ a: "Nadia Fassi", b: "Sans rendez-vous", tag: "Attente", tone: "yellow" },
							]}
						/>
					</Frame>
				),
			},
			{
				title: "Rendez-vous en un clic",
				text: "Le patient, l’heure libre, c’est réservé ; l’agenda du médecin se met à jour aussitôt.",
				picture: (
					<Frame title="Agenda" sub="Semaine du 21 déc.">
						<Agenda />
					</Frame>
				),
			},
			{
				title: "Encaissements et reçus",
				text: "Chaque visite réglée donne un reçu numéroté, le montant en lettres, prêt à imprimer.",
				picture: (
					<Frame title="Encaissé" sub="Juin – Déc">
						<Bars values={[71, 66, 58, 74, 79, 82, 88]} labels={MONTHS} unit="k" />
					</Frame>
				),
			},
			{
				title: "Paiements en retard signalés",
				text: "Les visites non réglées remontent avec le montant dû, pour relancer au bon moment.",
				picture: (
					<Frame title="Paiements en retard" sub="Décembre">
						<Rows
							rows={[
								{ a: "Omar Bennani", b: "Contrôle du 10 déc.", tag: "150 MAD", tone: "yellow" },
								{ a: "Nadia Fassi", b: "Consultation du 3 déc.", tag: "300 MAD", tone: "yellow" },
								{ a: "Karim Tazi", b: "Acte du 28 nov.", tag: "400 MAD", tone: "yellow" },
							]}
						/>
					</Frame>
				),
			},
			{
				title: "Couvertures et mutuelles",
				text: "CNSS, CNOPS, AMO ou assurance privée : la couverture de chaque patient est notée, selon votre liste.",
				picture: (
					<Frame title="Couvertures" sub="Patients du jour">
						<Rows
							rows={[
								{ a: "Salma Amrani", b: "CNSS", tag: "Oui", tone: "green" },
								{ a: "Omar Bennani", b: "CNOPS", tag: "Oui", tone: "green" },
								{ a: "Hind Alaoui", b: "Sans couverture", tag: "Non", tone: "yellow" },
							]}
						/>
					</Frame>
				),
			},
			{
				title: "La caisse du jour",
				text: "Ce qui est encaissé, par moyen de paiement, et la clôture de caisse en fin de journée.",
				picture: (
					<Frame title="Caisse" sub="Mardi 22 déc.">
						<Rows
							rows={[
								{ a: "Espèces", b: "13 reçus", tag: "3 950 MAD", tone: "green" },
								{ a: "Carte", b: "3 reçus", tag: "900 MAD", tone: "green" },
								{ a: "Reste à encaisser", b: "2 visites", tag: "600 MAD", tone: "yellow" },
							]}
						/>
					</Frame>
				),
			},
		],
		more: ["Note RDV du médecin", "Patients archivés", "Impression des reçus"],
	},
];

/** All the parts of the app, in three tabs. */
export function Modules() {
	const [active, setActive] = useState(TABS[0].value);

	return (
		<section id="modules" aria-labelledby="modules-title" className="py-14 sm:py-16">
			<div className="mx-auto max-w-7xl px-6 sm:px-10">
				<div className="grid items-end gap-6 lg:grid-cols-2 lg:gap-16">
					<div>
						<span className="bg-card inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium">
							<IconSparkles className="text-warning size-3.5" /> Fonctionnalités
						</span>
						<h2 id="modules-title" className="mt-5 text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
							Tout ce qu’il faut pour faire tourner{" "}
							<span className="text-primary font-serif font-medium tracking-normal italic">votre cabinet</span>
						</h2>
					</div>
					<p className="text-muted-foreground text-base leading-relaxed sm:text-lg lg:pb-2">
						Un socle commun pour tout le cabinet, puis un espace pensé pour le médecin et un autre pour la secrétaire.
					</p>
				</div>

				<div className="-mx-6 mt-10 overflow-x-auto px-6 sm:mx-0 sm:px-0">
					<div role="tablist" aria-label="Fonctionnalités" className="inline-flex items-center gap-1 rounded-full bg-gray-100 p-1">
						{TABS.map(({ value, label, icon: Icon }) => {
							const on = value === active;
							return (
								<button
									key={value}
									type="button"
									role="tab"
									id={`modules-tab-${value}`}
									aria-selected={on}
									aria-controls={`modules-panel-${value}`}
									onClick={() => setActive(value)}
									className={cn(
										"flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold whitespace-nowrap transition-colors",
										on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
									)}
								>
									<Icon className="size-[1.125rem]" />
									{label}
								</button>
							);
						})}
					</div>
				</div>

				{TABS.filter((t) => t.value === active).map((tab) => (
					<div
						key={tab.value}
						role="tabpanel"
						id={`modules-panel-${tab.value}`}
						aria-labelledby={`modules-tab-${tab.value}`}
						className="animate-in fade-in slide-in-from-bottom-2 mt-8"
					>
						<div className="grid gap-4 rounded-xl bg-gray-100/60 p-3 sm:gap-5 sm:p-5 md:grid-cols-2 lg:grid-cols-3">
							{tab.cards.map((c) => (
								<article key={c.title} className="group flex flex-col rounded-xl bg-white p-3 sm:p-4">
									{c.picture}
									<div className="px-2 pt-6 pb-3 sm:px-3">
										<h3 className="group-hover:text-primary text-xl font-semibold tracking-tight transition-colors duration-300">{c.title}</h3>
										<p className="text-muted-foreground mt-2 text-[15px] leading-relaxed">{c.text}</p>
									</div>
								</article>
							))}
						</div>
						{tab.more.length > 0 && (
							<div className="mt-6 flex flex-wrap items-center gap-2">
								<span className="text-muted-foreground me-1 text-sm font-medium">Et aussi :</span>
								{tab.more.map((m) => (
									<span key={m} className="rounded-full border bg-white px-3 py-1.5 text-sm font-medium">
										{m}
									</span>
								))}
							</div>
						)}
					</div>
				))}
			</div>
		</section>
	);
}
