"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * A card lit by a soft violet light that follows the pointer, with its border
 * catching the same light. The position goes through CSS variables, so
 * moving the pointer never re-renders.
 */
export function SpotlightCard({ className, children }: { className?: string; children: ReactNode }) {
	const ref = useRef<HTMLDivElement>(null);

	function onMove(e: React.PointerEvent<HTMLDivElement>) {
		const el = ref.current;
		if (!el) return;
		const r = el.getBoundingClientRect();
		el.style.setProperty("--x", `${e.clientX - r.left}px`);
		el.style.setProperty("--y", `${e.clientY - r.top}px`);
	}

	return (
		<div
			ref={ref}
			onPointerMove={onMove}
			className={cn(
				"group/spot relative overflow-hidden rounded-xl border bg-white",
				// The border lit near the pointer.
				"before:pointer-events-none before:absolute before:inset-0 before:rounded-[inherit] before:p-px before:opacity-0 before:transition-opacity before:duration-300 hover:before:opacity-100",
				"before:[background:radial-gradient(220px_circle_at_var(--x)_var(--y),var(--brand),transparent_70%)]",
				"before:[mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]",
				// The glow inside.
				"after:pointer-events-none after:absolute after:inset-0 after:opacity-0 after:transition-opacity after:duration-300 hover:after:opacity-100",
				"after:[background:radial-gradient(320px_circle_at_var(--x)_var(--y),color-mix(in_oklab,var(--brand)_8%,transparent),transparent_70%)]",
				className,
			)}
		>
			<div className="relative z-10 h-full">{children}</div>
		</div>
	);
}
