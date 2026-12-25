"use client";

import { useState } from "react";
import { IconBuilding, IconCheckCircle, IconFlash, IconHealth } from "@/components/icons";
import { demoHref, PLANS, TRIAL_DAYS } from "@/lib/site";
import { cn } from "@/lib/utils";

/*
 * Fourth screen, « Tarifs »: a monthly / yearly switch, then the three plans
 * side by side. The featured one is plum with a « Le plus choisi » badge;
 * each card has its icon, its price, a button, one line about it, and a white
 * box with what it includes. No shadows.
 */

const accent = "text-primary font-serif font-medium tracking-normal italic";
const ICONS = {
	starter: IconHealth,
	pro: IconFlash,
	enterprise: IconBuilding,
} as const;
const mad = (n: number) => n.toLocaleString("fr-FR");

export function Pricing() {
	const [yearly, setYearly] = useState(false);

	return (
		<section id="tarifs" className="py-14 sm:py-16">
			<div className="mx-auto max-w-7xl px-6 sm:px-10">
				<div className="mx-auto max-w-2xl text-center">
					<h2 className="text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
						Découvrez <span className={accent}>nos offres</span>
					</h2>
					<p className="text-muted-foreground mx-auto mt-2 max-w-lg text-[15px] leading-relaxed sm:text-base">
						Une offre pour chaque cabinet, du médecin seul aux cabinets à
						plusieurs sites. {TRIAL_DAYS} jours d’essai gratuit, sans
						engagement.
					</p>

					{/* Monthly or yearly. */}
					<div
						role="group"
						aria-label="Période de facturation"
						className="mt-8 inline-flex items-center gap-1 rounded-full bg-gray-100 p-1"
					>
						<Toggle on={!yearly} onClick={() => setYearly(false)}>
							Mensuel
						</Toggle>
						<Toggle on={yearly} onClick={() => setYearly(true)}>
							Annuel
							<span className="bg-warning text-ink rounded-full px-2 py-0.5 text-[10px] font-semibold">
								2 mois offerts
							</span>
						</Toggle>
					</div>
				</div>

				<div className="mt-14 grid gap-4 lg:grid-cols-3">
					{PLANS.map((plan) => {
						const Icon =
							ICONS[plan.key as keyof typeof ICONS] ?? IconHealth;
						const dark = !!plan.featured;
						return (
							<article
								key={plan.key}
								className={cn(
									"flex flex-col rounded-xl p-4 sm:p-5",
									dark ? "bg-brand text-white" : "bg-gray-100/70",
								)}
							>
								<div className="flex items-start justify-between gap-3 px-2 pt-2">
									<span className="flex items-center gap-3">
										<Icon className="size-7" />
										<span className="text-lg font-semibold tracking-tight">
											{plan.name}
										</span>
									</span>
									{dark && (
										<span className="bg-warning text-ink rounded-full px-3.5 py-1.5 text-xs font-semibold">
											Le plus choisi
										</span>
									)}
								</div>

								<p className="mt-8 flex items-baseline gap-1.5 px-2">
									<span className="text-5xl font-semibold tracking-tight tabular-nums">
										{mad(yearly ? plan.annual : plan.monthly)}
									</span>
									<span className="text-sm font-semibold">MAD</span>
									<span
										className={cn(
											"text-sm",
											dark ? "text-white/70" : "text-muted-foreground",
										)}
									>
										/ {yearly ? "an" : "mois"}
									</span>
								</p>

								<a
									href={demoHref}
									className={cn(
										"mt-6 py-3 text-center text-sm font-semibold",
										dark
											? "btn-3d text-ink bg-white [--btn-edge:color-mix(in_oklab,var(--brand)_55%,#be95c4)]"
											: "rounded-lg border text-foreground bg-card",
									)}
								>
									Commencer l’essai
								</a>
								<p
									className={cn(
										"mt-4 px-2 text-center text-sm",
										dark ? "text-white/75" : "text-muted-foreground",
									)}
								>
									{plan.description}
								</p>

								<div className="bg-card text-foreground mt-6 flex-1 rounded-xl p-5 sm:p-6">
									<p className="text-muted-foreground text-sm">Inclus :</p>
									<ul className="mt-4 grid gap-3 text-[15px]">
										{plan.highlights.map((h) =>
											h.endsWith(":") ? (
												<li key={h} className="text-sm font-semibold">
													{h}
												</li>
											) : (
												<li key={h} className="flex items-start gap-2.5">
													<IconCheckCircle className="text-foreground mt-0.5 size-[1.125rem] shrink-0" />
													{h}
												</li>
											),
										)}
									</ul>
								</div>
							</article>
						);
					})}
				</div>
			</div>
		</section>
	);
}

function Toggle({
	on,
	onClick,
	children,
}: {
	on: boolean;
	onClick: () => void;
	children: React.ReactNode;
}) {
	return (
		<button
			type="button"
			aria-pressed={on}
			onClick={onClick}
			className={cn(
				"flex h-10 items-center gap-2 rounded-full px-5 text-sm font-medium transition-colors",
				on ? "bg-ink text-white" : "text-foreground hover:bg-white/70",
			)}
		>
			{children}
		</button>
	);
}
