/*
 * The background of a plum panel: depth towards the bottom, two soft glows
 * (a light violet one and a soft yellow one), a soft light in the middle, a fine
 * dot grid that fades towards the edges and a hairline of light along the
 * top. Still, purely decorative. Place it first inside a `relative
 * overflow-hidden` panel and give the content `relative`.
 */
export function PlumBackdrop() {
	return (
		<div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
			{/* Depth: a darker plum towards the bottom. */}
			<div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_0%,transparent_0%,color-mix(in_oklab,var(--brand)_70%,black)_100%)]" />

			{/* Glows. */}
			<div className="absolute -top-40 -start-32 size-[34rem] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--brand)_45%,#b8adff)_0%,transparent_100%)] opacity-60 blur-2xl" />
			<div className="absolute -end-40 -bottom-48 size-[30rem] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--sun)_60%,transparent)_0%,transparent_100%)] opacity-35 blur-2xl" />
			<div className="absolute top-1/3 start-1/2 size-[22rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(255_255_255_/_0.14)_0%,transparent_100%)] opacity-80 blur-xl" />

			{/* A fine dot grid, clearest in the middle. */}
			<div className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255_/_0.16)_1px,transparent_1px)] [mask-image:radial-gradient(70%_60%_at_50%_45%,black,transparent)] bg-[size:22px_22px]" />

			{/* A hairline of light along the top edge. */}
			<div className="absolute inset-x-10 top-0 h-px bg-linear-to-r from-transparent via-white/40 to-transparent" />
		</div>
	);
}
