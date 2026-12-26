"use client";

import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { IconArrowRight } from "@/components/icons";
import { demoHref, FEATURE_MENU, featureHref } from "@/lib/site";

/*
 * The navbar's « Fonctionnalités » mega menu, laid out after SimplePractice's:
 * a wide yellow card (title, a line, two links) beside a picture card for
 * the latest feature, then the feature pages in four titled columns.
 */

const outline = "btn-line inline-flex h-10 items-center px-5 text-sm font-semibold";

export function FeaturesMenu({ onNavigate }: { onNavigate: () => void }) {
	const reduce = useReducedMotion();
	return (
		<motion.div
			id="features-menu"
			initial={reduce ? false : { opacity: 0, y: -8 }}
			animate={{ opacity: 1, y: 0 }}
			exit={reduce ? undefined : { opacity: 0, y: -8 }}
			transition={{ duration: 0.18, ease: "easeOut" }}
			className="bg-background fixed inset-x-0 top-16 hidden border-y lg:block shadow-2xl shadow-ink/5"
		>
			<div className="mx-auto max-w-7xl px-10 pt-8 pb-10">
			<div className="grid grid-cols-[1fr_22rem] gap-5">
				<div className="flex flex-col justify-center rounded-xl bg-[color-mix(in_oklab,var(--sun)_70%,white)] px-8 py-7">
					<p className="text-2xl font-semibold tracking-tight">Fonctionnalités</p>
					<p className="text-foreground/75 mt-2 max-w-xl text-[15px] leading-relaxed">
						De l’accueil des patients à la caisse du soir, tout ce qu’il faut pour faire tourner votre cabinet.
					</p>
					<div className="mt-5 flex gap-3">
						<Link href="/#fonctionnalites" onClick={onNavigate} className={outline}>
							Vue d’ensemble
						</Link>
						<a href={demoHref} onClick={onNavigate} className={outline}>
							Demander une démo
						</a>
					</div>
				</div>

				<Link
					href={featureHref("ordonnances")}
					onClick={onNavigate}
					className="group relative isolate flex min-h-44 flex-col justify-between overflow-hidden rounded-xl p-6 text-white"
				>
					<Image
						src="/hero-stethoscope-plum.jpg"
						alt=""
						fill
						sizes="22rem"
						className="-z-10 object-cover transition-transform duration-500 group-hover:scale-105"
					/>
					<span className="absolute inset-0 -z-10 bg-linear-to-r from-[#1c1440]/90 via-[#1c1440]/60 to-transparent" />
					<span>
						<span className="bg-sun text-foreground rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase">
							Nouveau
						</span>
						<span className="mt-3 block text-xl leading-snug font-semibold">
							Les médicaments du Maroc dans vos ordonnances
						</span>
					</span>
					<span className="inline-flex items-center gap-1.5 text-sm font-semibold underline decoration-[1.5px] underline-offset-[6px]">
						En savoir plus <IconArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
					</span>
				</Link>
			</div>

			<div className="mt-8 grid grid-cols-4 gap-6 px-2">
				{FEATURE_MENU.map((group) => (
					<div key={group.title}>
						<p className="text-muted-foreground text-xs font-semibold tracking-[0.08em] uppercase">{group.title}</p>
						<ul className="mt-4 grid gap-1">
							{group.links.map((link) => (
								<li key={link.slug}>
									<Link
										href={featureHref(link.slug)}
										onClick={onNavigate}
										className="hover:text-primary group/link -mx-2 flex items-center justify-between rounded-lg px-2 py-2 text-[15px] transition-colors hover:bg-gray-50"
									>
										{link.label}
										<IconArrowRight className="size-3.5 -translate-x-1 opacity-0 transition-all group-hover/link:translate-x-0 group-hover/link:opacity-100" />
									</Link>
								</li>
							))}
						</ul>
					</div>
				))}
			</div>
			</div>
		</motion.div>
	);
}
