"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

/*
 * Scroll animations for the landing: a block fades in and rises a little the
 * first time it comes into view. `Stagger` does the same for its
 * `StaggerItem` children one after the other. People who ask their system
 * to reduce motion get the content as is.
 */

const EASE = [0.22, 1, 0.36, 1] as const;

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
	const reduce = useReducedMotion();
	if (reduce) return <div className={className}>{children}</div>;
	return (
		<motion.div
			className={className}
			initial={{ opacity: 0, y: 28 }}
			whileInView={{ opacity: 1, y: 0 }}
			viewport={{ once: true, amount: 0.15 }}
			transition={{ duration: 0.7, ease: EASE, delay }}
		>
			{children}
		</motion.div>
	);
}

export function Stagger({ children, className, gap = 0.1 }: { children: ReactNode; className?: string; gap?: number }) {
	const reduce = useReducedMotion();
	if (reduce) return <div className={className}>{children}</div>;
	return (
		<motion.div
			className={className}
			initial="hidden"
			whileInView="shown"
			viewport={{ once: true, amount: 0.2 }}
			variants={{ hidden: {}, shown: { transition: { staggerChildren: gap } } }}
		>
			{children}
		</motion.div>
	);
}

export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
	const reduce = useReducedMotion();
	if (reduce) return <div className={className}>{children}</div>;
	return (
		<motion.div
			className={className}
			variants={{
				hidden: { opacity: 0, y: 24 },
				shown: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
			}}
		>
			{children}
		</motion.div>
	);
}
