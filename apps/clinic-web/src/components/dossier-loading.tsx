"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { IconFolderOpen } from "@/components/icons";

const EVENT = "cabinova:dossier-loading";

/** From a click that opens a dossier: the overlay shows at once, before the page starts loading. */
export const startDossierLoading = () =>
	window.dispatchEvent(new CustomEvent(EVENT, { detail: true }));
/** The dossier won't open after all (the visit couldn't start): the overlay goes. */
export const stopDossierLoading = () =>
	window.dispatchEvent(new CustomEvent(EVENT, { detail: false }));

/** « Dossier en chargement… » over the whole page, while the doctor's dossier opens. */
export function DossierLoadingOverlay() {
	const t = useTranslations("dossier");
	return (
		<div
			role="status"
			aria-live="polite"
			className="animate-in fade-in fixed inset-0 z-[100] flex items-center justify-center bg-[color-mix(in_oklab,var(--sidebar)_55%,transparent)] backdrop-blur-md duration-300"
		>
			<div className="animate-in zoom-in-95 fade-in flex w-72 flex-col items-center gap-5 rounded-3xl border border-white/15 bg-white/10 px-8 py-8 text-white shadow-[0_24px_60px_-12px_rgb(0_0_0/0.5)] backdrop-blur-xl duration-300">
				{/* A folder in a ring that turns. */}
				<span className="relative flex size-16 items-center justify-center">
					<span className="absolute inset-0 rounded-full border-2 border-white/15" />
					<span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-white motion-reduce:animate-none" />
					<span className="flex size-11 items-center justify-center rounded-full bg-white text-[var(--sidebar)] shadow-lg">
						<IconFolderOpen className="size-5" />
					</span>
				</span>
				<div className="grid gap-1 text-center">
					<p className="text-base font-semibold tracking-tight">
						{t("loadingOverlay")}
					</p>
					<p className="text-xs text-white/70">{t("loadingOverlayHint")}</p>
				</div>
				{/* A bar that keeps moving: there is no percentage to show. */}
				<span className="relative h-1 w-full overflow-hidden rounded-full bg-white/15">
					<span className="dossier-loading-bar absolute inset-y-0 w-1/3 rounded-full bg-white" />
				</span>
			</div>
		</div>
	);
}

/** In the clinic pages: shows the overlay from startDossierLoading() until the page changes. */
export function DossierLoadingHost() {
	const pathname = usePathname();
	// The page it was asked from: once the page changes, the dossier's own loading screen takes over.
	const [shownOn, setShownOn] = useState<string | null>(null);
	useEffect(() => {
		const on = (e: Event) =>
			setShownOn(
				(e as CustomEvent<boolean>).detail ? window.location.pathname : null,
			);
		window.addEventListener(EVENT, on);
		return () => window.removeEventListener(EVENT, on);
	}, []);
	return shownOn === pathname ? <DossierLoadingOverlay /> : null;
}
