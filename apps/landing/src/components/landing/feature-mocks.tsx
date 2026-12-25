"use client";

import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { IconCalendar, IconChevronDown, IconClock, IconClose, IconHealth, IconPlus, IconUsers } from "@/components/icons";
import { cn } from "@/lib/utils";

/*
 * The three animated drawings of « Pourquoi Cabinova ». Each one plays a short
 * loop while it is on screen: patients arriving in the waiting room, the
 * doctor and the secretary around the cabinet with patients joining, and a
 * visit length being picked. With reduced motion they stay still. The data is
 * made up for the drawing, not live.
 */

const EASE = [0.22, 1, 0.36, 1] as const;

/** Counts 0, 1, 2… every `ms` while `ref` is on screen; stays at 0 with reduced motion. */
function useTicker(ms: number) {
	const ref = useRef<HTMLDivElement>(null);
	const inView = useInView(ref, { amount: 0.4 });
	const reduce = useReducedMotion();
	const [tick, setTick] = useState(0);
	useEffect(() => {
		if (!inView || reduce) return;
		const id = setInterval(() => setTick((t) => t + 1), ms);
		return () => clearInterval(id);
	}, [inView, reduce, ms]);
	return { ref, tick, still: !!reduce };
}

function Chip({ children, tone }: { children: ReactNode; tone?: "warn" | "ok" }) {
	return (
		<span
			className={cn(
				"inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap",
				tone === "warn" && "border-transparent bg-[color-mix(in_oklab,var(--warning)_25%,white)] text-[var(--warning-strong)]",
				tone === "ok" && "border-transparent bg-[color-mix(in_oklab,var(--success)_18%,white)] text-[var(--success)]",
				!tone && "bg-white",
			)}
		>
			{children}
		</span>
	);
}

/* ——— Waiting room: a new patient arrives every few seconds ——— */

const ARRIVALS = [
	{ name: "Salma Amrani", time: "10:30", arrived: "10:12", file: "1042", kind: "Sans RDV", act: "Consultation", cover: "CNSS", initials: "SA" },
	{ name: "Omar Benali", time: "10:45", arrived: "10:31", file: "0877", kind: "RDV", act: "Contrôle", cover: "CNOPS", initials: "OB" },
	{ name: "Hajar Alaoui", time: "11:00", arrived: "10:52", file: "1105", kind: "RDV", act: "Consultation", cover: "AMO", initials: "HA" },
	{ name: "Nabil Fassi", time: "11:15", arrived: "11:03", file: "0951", kind: "Sans RDV", act: "Échographie", cover: "Mutuelle", initials: "NF" },
];

export function WaitingMock() {
	const { ref, tick, still } = useTicker(2800);
	const p = ARRIVALS[tick % ARRIVALS.length];
	const queue = [0, 1, 2].map((k) => ARRIVALS[(tick + k + 1) % ARRIVALS.length].initials);

	return (
		<div ref={ref} className="w-full max-w-xs rounded-lg border bg-white">
			<div className="flex items-center justify-between border-b px-3.5 py-2.5">
				<span className="flex items-center gap-2 text-xs font-semibold">
					<IconClock className="text-muted-foreground size-3.5" /> Salle d’attente
					<span className="relative flex size-1.5">
						{!still && <span className="bg-success absolute inline-flex size-full animate-ping rounded-full opacity-70" />}
						<span className="bg-success relative inline-flex size-1.5 rounded-full" />
					</span>
				</span>
				<span className="bg-accent text-primary relative overflow-hidden rounded-md px-1.5 text-[10px] font-semibold tabular-nums">
					<AnimatePresence mode="popLayout" initial={false}>
						<motion.span
							key={tick}
							className="block"
							initial={{ y: 10, opacity: 0 }}
							animate={{ y: 0, opacity: 1 }}
							exit={{ y: -10, opacity: 0 }}
							transition={{ duration: 0.35, ease: EASE }}
						>
							{3 + (tick % 3)}
						</motion.span>
					</AnimatePresence>
				</span>
			</div>
			<div className="relative h-[5.75rem] overflow-hidden px-3.5 pt-3">
				<AnimatePresence mode="popLayout" initial={false}>
					<motion.div
						key={tick}
						initial={{ y: 28, opacity: 0, filter: "blur(4px)" }}
						animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
						exit={{ y: -28, opacity: 0, filter: "blur(4px)" }}
						transition={{ duration: 0.55, ease: EASE }}
					>
						<div className="flex flex-wrap gap-1.5">
							<Chip tone={p.kind === "Sans RDV" ? "warn" : "ok"}>{p.kind}</Chip>
							<Chip>{p.act}</Chip>
							<Chip>{p.cover}</Chip>
						</div>
						<p className="mt-2.5 text-sm font-semibold">
							{p.name} · {p.time}
						</p>
						<p className="text-muted-foreground text-[10px]">
							Arrivée à {p.arrived} · dossier n° {p.file}
						</p>
					</motion.div>
				</AnimatePresence>
			</div>
			<div className="flex items-center justify-between px-3.5 pb-3">
				<div className="flex -space-x-1.5">
					{queue.map((i, k) => (
						<motion.span
							key={`${tick}-${k}`}
							initial={still ? false : { scale: 0.4, opacity: 0 }}
							animate={{ scale: 1, opacity: 1 }}
							transition={{ duration: 0.4, delay: 0.15 + k * 0.08, ease: EASE }}
							className="bg-accent text-primary grid size-6 place-items-center rounded-full border-2 border-white text-[8px] font-semibold"
						>
							{i}
						</motion.span>
					))}
					<span className="grid size-6 place-items-center rounded-full border-2 border-white bg-gray-100 text-[8px] font-semibold">+2</span>
				</div>
				<Chip>
					<IconCalendar className="size-3" /> Aujourd’hui
				</Chip>
			</div>
			<p className="text-muted-foreground flex items-center gap-1.5 border-t px-3.5 py-2.5 text-[11px] font-medium">
				<IconPlus className="text-primary size-3.5" /> Ajouter un patient
			</p>
		</div>
	);
}

/* ——— The team: doctor and secretary float, patients join the empty slots ——— */

const ROWS = [
	["", "SA", "doc", ""],
	["OB", "C", "HA"],
	["", "sec", "NF", ""],
];
/** The dashed slots, in the order patients fill them, and who arrives. */
const SLOTS = [
	[0, 3, "YK"],
	[2, 0, "IM"],
	[0, 0, "KR"],
	[2, 3, "AB"],
] as const;

export function TeamMock() {
	const { ref, tick, still } = useTicker(1600);
	const active = SLOTS[tick % SLOTS.length];

	return (
		<div ref={ref} className="relative flex flex-col items-center gap-2">
			{ROWS.map((row, r) => (
				<div key={r} className="flex gap-2">
					{row.map((t, i) => {
						const tile = "grid size-14 place-items-center rounded-xl text-xs font-semibold";
						if (t === "") {
							const filled = !still && active[0] === r && active[1] === i;
							return (
								<span key={i} className={cn(tile, "relative border border-dashed bg-white/60")}>
									<AnimatePresence>
										{filled && (
											<motion.span
												key={tick}
												className="bg-accent text-primary absolute inset-0 grid place-items-center rounded-xl"
												initial={{ scale: 0.3, opacity: 0 }}
												animate={{ scale: 1, opacity: 1 }}
												exit={{ scale: 0.6, opacity: 0 }}
												transition={{ type: "spring", stiffness: 320, damping: 20 }}
											>
												{active[2]}
											</motion.span>
										)}
									</AnimatePresence>
								</span>
							);
						}
						if (t === "C")
							return (
								<span key={i} className="relative">
									{!still &&
										[0, 1].map((k) => (
											<motion.span
												key={k}
												className="border-warning absolute inset-0 rounded-xl border-2"
												initial={{ scale: 1, opacity: 0.7 }}
												animate={{ scale: 1.6, opacity: 0 }}
												transition={{ duration: 2.4, repeat: Infinity, delay: k * 1.2, ease: "easeOut" }}
											/>
										))}
									<span className={cn(tile, "bg-primary text-primary-foreground relative text-xl")}>C</span>
								</span>
							);
						if (t === "doc" || t === "sec")
							return (
								<motion.span
									key={i}
									className="relative"
									animate={still ? undefined : { y: t === "doc" ? [0, -5, 0] : [0, 5, 0] }}
									transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut", delay: t === "doc" ? 0 : 1.6 }}
								>
									<span className={cn(tile, "bg-ink text-white")}>
										{t === "doc" ? <IconHealth className="size-5" /> : <IconUsers className="size-5" />}
									</span>
									<span
										className={cn(
											"bg-ink absolute rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-white",
											t === "doc" ? "-top-3 left-10" : "-bottom-3 right-10",
										)}
									>
										{t === "doc" ? "Médecin" : "Secrétaire"}
									</span>
								</motion.span>
							);
						return (
							<motion.span
								key={i}
								className={cn(tile, "bg-accent text-primary")}
								animate={still ? undefined : { opacity: [1, 0.55, 1] }}
								transition={{ duration: 2.6, repeat: Infinity, delay: (r * 3 + i) * 0.35, ease: "easeInOut" }}
							>
								{t}
							</motion.span>
						);
					})}
				</div>
			))}
		</div>
	);
}

/* ——— Visit length: the quick durations get picked one after the other ——— */

const QUICK = [10, 15, 20, 30, 45];
const PICKS = [2, 3, 1, 4, 0];

export function DurationMock() {
	const { ref, tick } = useTicker(2000);
	const minutes = QUICK[PICKS[tick % PICKS.length]];
	const end = 10 * 60 + 30 + minutes;
	const endLabel = `${Math.floor(end / 60)}:${String(end % 60).padStart(2, "0")}`;

	return (
		<div ref={ref} className="w-full max-w-xs rounded-lg border bg-white">
			<div className="flex items-start gap-2.5 border-b px-3.5 py-2.5">
				<span className="grid size-6 shrink-0 place-items-center rounded-full border">
					<IconClock className="size-3" />
				</span>
				<span className="min-w-0 flex-1">
					<span className="block text-xs font-semibold">Durée du rendez-vous</span>
					<span className="text-muted-foreground block text-[10px]">Début et fin, ou une durée toute faite</span>
				</span>
				<IconClose className="text-muted-foreground size-3.5" />
			</div>
			<div className="grid grid-cols-2 gap-2 px-3.5 pt-3">
				{[
					["Début", "10:30"],
					["Fin", endLabel],
				].map(([k, v]) => (
					<span key={k}>
						<span className="text-muted-foreground block text-[10px]">{k}</span>
						<span className="mt-1 flex items-center justify-between overflow-hidden rounded-md border px-2 py-1 text-[11px] tabular-nums">
							<AnimatePresence mode="popLayout" initial={false}>
								<motion.span
									key={v}
									initial={{ y: 12, opacity: 0 }}
									animate={{ y: 0, opacity: 1 }}
									exit={{ y: -12, opacity: 0 }}
									transition={{ duration: 0.35, ease: EASE }}
								>
									{v}
								</motion.span>
							</AnimatePresence>
							<IconChevronDown className="text-muted-foreground size-3" />
						</span>
					</span>
				))}
			</div>
			<div className="px-3.5 pt-3">
				<span className="text-muted-foreground block text-[10px]">Durée rapide</span>
				<div className="mt-1 flex flex-wrap gap-1">
					{QUICK.map((q) => (
						<span key={q} className="relative rounded-md border px-1.5 py-0.5 text-[10px]">
							{q === minutes && (
								<motion.span
									layoutId="duration-pick"
									className="border-primary/30 bg-accent absolute -inset-px rounded-md border"
									transition={{ type: "spring", stiffness: 380, damping: 30 }}
								/>
							)}
							<span className={cn("relative", q === minutes && "text-primary font-semibold")}>{q} min</span>
						</span>
					))}
				</div>
			</div>
			<div className="mt-3 flex items-center justify-between border-t px-3.5 py-2.5">
				<span className="text-muted-foreground text-[10px]">
					Durée : <span className="text-foreground font-semibold tabular-nums">{minutes} min</span>
				</span>
				<span className="flex gap-1.5">
					<span className="rounded-md border px-2 py-1 text-[10px] font-medium">Annuler</span>
					<motion.span
						key={tick}
						className="bg-primary text-primary-foreground rounded-md px-2 py-1 text-[10px] font-semibold"
						initial={{ scale: 1 }}
						animate={{ scale: [1, 0.92, 1] }}
						transition={{ duration: 0.35, delay: 0.9 }}
					>
						Appliquer
					</motion.span>
				</span>
			</div>
		</div>
	);
}
