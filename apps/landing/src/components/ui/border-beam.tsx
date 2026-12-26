"use client";

import { motion, useReducedMotion } from "motion/react";

/*
 * A beam of light running around the border of its parent (which must be
 * relative and rounded): a turning violet-to-yellow conic gradient, masked
 * down to a 1px ring. Hidden when the visitor prefers reduced motion.
 */
export function BorderBeam({ duration = 8 }: { duration?: number }) {
	const reduce = useReducedMotion();
	if (reduce) return null;
	return (
		<div
			aria-hidden
			className="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-[inherit] p-px [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]"
		>
			<motion.div
				className="absolute top-1/2 left-1/2 size-[2400px] -translate-x-1/2 -translate-y-1/2 [background:conic-gradient(from_0deg,transparent_0deg,transparent_300deg,var(--brand)_340deg,var(--sun)_356deg,transparent_360deg)]"
				animate={{ rotate: 360 }}
				transition={{ duration, ease: "linear", repeat: Infinity }}
			/>
		</div>
	);
}
