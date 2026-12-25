"use client";

import { motion, useReducedMotion } from "motion/react";
import { SPECIALTIES } from "@/lib/site";
import { cn } from "@/lib/utils";

/*
 * The specialties as white pills tumbled into a pile, used in « Pourquoi
 * Cabinova ». When the pile comes into view they drop in one after the other
 * and settle at their angle. Each pill sits at a fixed spot (centre in %,
 * height from the bottom, angle) so the pile looks the same on every visit.
 */

/** Where each pill lands: centre from the left (%), bottom (rem), angle (deg). Bottom row first. */
const SPOTS: [number, number, number][] = [
	[17, 0.4, -4],
	[50, 0.2, 5],
	[83, 0.5, -6],
	[25, 3.4, 8],
	[56, 3.2, -6],
	[84, 3.5, 10],
	[18, 6.4, -10],
	[48, 6.6, 6],
	[78, 6.3, -4],
	[32, 9.6, 12],
	[60, 9.4, -8],
	[86, 9.8, 5],
]

export function SpecialtyPile({ className }: { className?: string }) {
	const reduce = useReducedMotion();

	return (
		<motion.ul
			aria-label="Spécialités prises en charge"
			className={cn("relative h-60 sm:h-64", className)}
			initial={reduce ? false : "hidden"}
			whileInView="shown"
			viewport={{ once: true, amount: 0.5 }}
		>
			{SPECIALTIES.map((name, i) => {
				const [x, bottom, angle] = SPOTS[i % SPOTS.length];
				return (
					<li
						key={name}
						className="absolute"
						style={{ left: `${x}%`, bottom: `${bottom}rem`, transform: `translateX(-50%) rotate(${angle}deg)`, zIndex: i }}
					>
						<motion.span
							className="block rounded-full bg-brand text-white px-3 py-2 text-xs font-medium whitespace-nowrap sm:px-4 sm:py-2.5 sm:text-sm"
							variants={{
								hidden: { y: -320, opacity: 0, rotate: angle > 0 ? -18 : 18 },
								shown: { y: 0, opacity: 1, rotate: 0, transition: { type: "spring", stiffness: 260, damping: 18, delay: 0.15 + i * 0.07 } },
							}}
						>
							{name}
						</motion.span>
					</li>
				);
			})}
		</motion.ul>
	);
}
